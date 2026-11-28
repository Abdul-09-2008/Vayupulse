import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  buildCivicPrompt,
  buildGroundedSystemPrompt,
  createRateLimiter,
  extractClientIp,
  parseCivicReportFormat,
  sanitizeChatMessages,
  validateAndSanitizeContext,
} from './src/server/serverUtils';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function generateWithFallbackModels(
  ai: GoogleGenAI,
  contents: Array<{ role: string; parts: Array<{ text: string }> }>,
  systemInstruction: string
) {
  const candidateModels = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'] as const;
  let response;
  let lastError: unknown = null;

  for (const modelName of candidateModels) {
    let shouldTryNextModel = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await ai.models.generateContent({
          model: modelName,
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        lastError = null;
        break;
      } catch (attemptErr: unknown) {
        lastError = attemptErr;
        const msg = attemptErr instanceof Error ? attemptErr.message : '';
        const isAuth =
          msg.includes('403') ||
          msg.includes('400') ||
          msg.includes('PERMISSION_DENIED') ||
          msg.includes('API_KEY_INVALID');
        const isQuota = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');

        if (isAuth) {
          throw attemptErr;
        }
        if (isQuota) {
          shouldTryNextModel = true;
          break;
        }
        if (attempt === 1) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 650));
      }
    }
    if (response) break;
    if (!shouldTryNextModel && lastError) {
      continue;
    }
  }

  if (!response) {
    throw lastError ?? new Error('Failed to generate assistant response.');
  }

  return response;
}

function handleGeminiRouteError(routeLabel: string, err: unknown, res: Response) {
  const errMessage = err instanceof Error ? err.message : 'Unexpected upstream error';
  const statusCode =
    errMessage.includes('403') || errMessage.includes('PERMISSION_DENIED')
      ? 403
      : errMessage.includes('429') || errMessage.includes('RESOURCE_EXHAUSTED')
        ? 429
        : errMessage.includes('400') || errMessage.includes('API_KEY_INVALID')
          ? 400
          : 500;

  if (statusCode === 429) {
    console.warn(`[${routeLabel}] Gemini free-tier quota reached (429).`);
  } else {
    console.error(`[${routeLabel}] Gemini error:`, errMessage);
  }

  res.status(statusCode).json({
    error:
      statusCode === 403 || statusCode === 400
        ? 'Gemini API authentication failed. Please check GEMINI_API_KEY in Settings > Secrets.'
        : statusCode === 429
          ? 'Daily free-tier Gemini API quota reached. Please wait a bit or select a billing-enabled API key in Settings > Secrets.'
          : 'Unable to reach AI assistant right now. Please try again shortly.',
  });
}

function applySecurityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
}

function getRateLimitKey(req: Request): string {
  return (
    extractClientIp(req.headers, req.socket.remoteAddress) ||
    req.socket.remoteAddress ||
    'local-client'
  );
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(applySecurityHeaders);
  app.use(express.json({ limit: '128kb' }));

  const checkAiRateLimit = createRateLimiter({ windowMs: 60_000, maxRequests: 20 });
  const checkGeoRateLimit = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });

  app.get('/api/my-location', async (req: Request, res: Response) => {
    const rate = checkGeoRateLimit(getRateLimitKey(req));
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ detected: false, error: 'Too many location requests.' });
      return;
    }

    const clientIp = extractClientIp(req.headers, req.socket.remoteAddress);
    if (!clientIp) {
      res.json({ detected: false });
      return;
    }

    try {
      const lookupUrl = `https://ipwho.is/${encodeURIComponent(clientIp)}`;
      const geoRes = await fetch(lookupUrl, { signal: AbortSignal.timeout(3000) });
      if (geoRes.ok) {
        const geo = (await geoRes.json()) as {
          success?: boolean;
          city?: string;
          region?: string;
          country?: string;
          latitude?: number;
          longitude?: number;
        };

        if (
          geo.success &&
          geo.city &&
          typeof geo.latitude === 'number' &&
          typeof geo.longitude === 'number'
        ) {
          res.json({
            detected: true,
            city: geo.city,
            region: geo.region || '',
            country: geo.country || '',
            latitude: geo.latitude,
            longitude: geo.longitude,
          });
          return;
        }
      }
    } catch {
      // Fall through to secondary provider
    }

    try {
      const geoJsUrl = `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(clientIp)}.json`;
      const geoJsRes = await fetch(geoJsUrl, { signal: AbortSignal.timeout(3000) });
      if (geoJsRes.ok) {
        const geo = (await geoJsRes.json()) as {
          city?: string;
          region?: string;
          country?: string;
          latitude?: string | number;
          longitude?: string | number;
        };
        const lat = Number(geo.latitude);
        const lon = Number(geo.longitude);
        if (geo.city && Number.isFinite(lat) && Number.isFinite(lon)) {
          res.json({
            detected: true,
            city: geo.city,
            region: geo.region || '',
            country: geo.country || '',
            latitude: lat,
            longitude: lon,
          });
          return;
        }
      }
    } catch {
      // Ignore secondary lookup failure
    }

    res.json({ detected: false });
  });

  app.get('/api/reverse-geocode', async (req: Request, res: Response) => {
    const rate = checkGeoRateLimit(getRateLimitKey(req));
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({ found: false, error: 'Too many geocoding requests.' });
      return;
    }

    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      res.status(400).json({ error: 'Invalid latitude or longitude.' });
      return;
    }

    try {
      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('lat', lat.toFixed(4));
      url.searchParams.set('lon', lon.toFixed(4));
      url.searchParams.set('zoom', '12');

      const geoRes = await fetch(url.toString(), {
        headers: {
          'User-Agent': 'VayuPulse/1.0 (urban-air-quality-monitor)',
          'Accept-Language': 'en',
        },
        signal: AbortSignal.timeout(4000),
      });

      if (geoRes.ok) {
        const data = (await geoRes.json()) as {
          address?: {
            city?: string;
            town?: string;
            village?: string;
            suburb?: string;
            neighbourhood?: string;
            state_district?: string;
            state?: string;
            country?: string;
          };
        };

        const addr = data.address;
        if (addr) {
          const city =
            addr.city || addr.town || addr.village || addr.state_district || addr.state || '';
          if (city) {
            const locality = addr.suburb || addr.neighbourhood || '';
            res.json({
              found: true,
              city,
              locality,
              state: addr.state || '',
              country: addr.country || '',
            });
            return;
          }
        }
      }
    } catch {
      // Fall through to BigDataCloud fallback
    }

    try {
      const bdcUrl = new URL('https://api.bigdatacloud.net/data/reverse-geocode-client');
      bdcUrl.searchParams.set('latitude', lat.toFixed(4));
      bdcUrl.searchParams.set('longitude', lon.toFixed(4));
      bdcUrl.searchParams.set('localityLanguage', 'en');

      const bdcRes = await fetch(bdcUrl.toString(), { signal: AbortSignal.timeout(3500) });
      if (bdcRes.ok) {
        const bdc = (await bdcRes.json()) as {
          city?: string;
          locality?: string;
          principalSubdivision?: string;
          countryName?: string;
        };
        const city = bdc.city || bdc.locality || bdc.principalSubdivision || '';
        if (city) {
          res.json({
            found: true,
            city,
            locality: bdc.locality && bdc.locality !== city ? bdc.locality : '',
            state: bdc.principalSubdivision || '',
            country: bdc.countryName || '',
          });
          return;
        }
      }
    } catch {
      // Ignore secondary failure
    }

    res.json({ found: false });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const rate = checkAiRateLimit(getRateLimitKey(req));
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Too many requests. Please wait ${rate.retryAfterSec} seconds before asking again.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to use the AI assistant.',
      });
      return;
    }

    const body = req.body as { messages?: unknown; context?: unknown };
    const validatedMessages = sanitizeChatMessages(body?.messages);
    if (!validatedMessages.ok) {
      res.status(400).json({ error: validatedMessages.error });
      return;
    }

    const validatedContext = validateAndSanitizeContext(body?.context);
    if (!validatedContext.ok) {
      res.status(400).json({ error: validatedContext.error });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = buildGroundedSystemPrompt(validatedContext.value);
    const contents = validatedMessages.value.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));

    try {
      const response = await generateWithFallbackModels(ai, contents, systemInstruction);
      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      res.json({ reply: replyText });
    } catch (err: unknown) {
      handleGeminiRouteError('/api/chat', err, res);
    }
  });

  app.post('/api/civic-action', async (req: Request, res: Response) => {
    const rate = checkAiRateLimit(getRateLimitKey(req));
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      res.status(429).json({
        error: `Too many civic draft requests. Please wait ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate civic reports.',
      });
      return;
    }

    const body = req.body as { format?: unknown; context?: unknown };
    const format = parseCivicReportFormat(body?.format);
    if (!format) {
      res.status(400).json({ error: 'Invalid civic report template format.' });
      return;
    }

    const validatedContext = validateAndSanitizeContext(body?.context);
    if (!validatedContext.ok) {
      res.status(400).json({ error: validatedContext.error });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction =
      'You are VayuPulse Civic & Public Health Drafter. Write accurate, grounded, copy-ready civic grievances and community air quality advisories citing only the provided coordinates, timestamp, pollutant numbers, and detected emission source fingerprint.';
    const prompt = buildCivicPrompt(validatedContext.value, format);

    try {
      const response = await generateWithFallbackModels(
        ai,
        [{ role: 'user', parts: [{ text: prompt }] }],
        systemInstruction
      );
      const draft = response.text?.trim();
      if (!draft) {
        res.status(502).json({ error: 'Gemini returned an empty civic draft. Please try again.' });
        return;
      }
      res.json({ draft });
    } catch (err: unknown) {
      handleGeminiRouteError('/api/civic-action', err, res);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VayuPulse server listening on http://localhost:${PORT}`);
  });
}

startServer();
