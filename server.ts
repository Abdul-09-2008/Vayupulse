import 'dotenv/config';
import express, { Request, Response } from 'express';
import net from 'node:net';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { ACTIVITY_LABELS, SENSITIVITY_LABELS } from './src/utils/aqiLogic';
import type { ChatContextPayload, CivicReportFormat } from './src/types/airQuality';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface IncomingMessage {
  role: 'user' | 'assistant';
  text: string;
}

function buildGroundedSystemPrompt(ctx: ChatContextPayload): string {
  const hourlyCompact = ctx.hourlySummary
    .slice(0, 12)
    .map((h) => `${h.hour}: AQI ${h.aqi}, PM2.5 ${h.pm25}, NO2 ${h.no2}, O3 ${h.o3}`)
    .join(' | ');

  return [
    'You are VayuPulse AI, a grounded urban air quality and exposure timing advisor.',
    'STRICT GROUNDING RULES:',
    '1. Base every numeric claim strictly on the LIVE CONTEXT JSON below. Never invent readings, sensor names, or percentages.',
    '2. Respond concisely in plain, scannable prose (2 to 4 short sentences or up to 3 brief bullet points). Do not dump raw JSON.',
    '3. Tailor advice specifically to the user activity mode, sensitivity setting, pollutant ratios, wind/humidity conditions, and cleanest 2-hour window.',
    '4. If AQI is Severe (> 200), clearly advise indoor stay or N95 protection rather than outdoor exercise.',
    '5. Never give medical diagnoses; refer high-risk symptoms to a clinician.',
    '',
    'LIVE CONTEXT:',
    `- City: ${ctx.cityName} (${ctx.wardLabel}) [Coordinates: ${ctx.coordinates}, Source: ${ctx.dataSource}]`,
    `- Current US AQI: ${ctx.currentAqi} (${ctx.severityLabel})`,
    `- Dominant Pollutant: ${ctx.dominantPollutant}`,
    `- Current Pollutants: PM2.5 = ${ctx.pm25} µg/m³, PM10 = ${ctx.pm10} µg/m³, NO2 = ${ctx.no2} µg/m³, O3 = ${ctx.o3} µg/m³, UV = ${ctx.uvIndex}`,
    `- Meteorology & Ratios: Wind = ${ctx.windSpeedKmh} km/h, Humidity = ${ctx.relativeHumidityPct}%, PM10/PM2.5 ratio = ${ctx.pm10ToPm25Ratio}`,
    `- Detected Cause Fingerprint: ${ctx.causePrimarySource} — ${ctx.causeSummary}`,
    `- Cleanest 2-Hour Window: ${ctx.bestWindowLabel} (Avg US AQI ${ctx.bestWindowAqi}, cuts exposure by ~${ctx.exposureReductionPct}% vs peak ${ctx.peakWindowLabel} at AQI ${ctx.peakWindowAqi})`,
    `- User Mode: Activity = ${ACTIVITY_LABELS[ctx.activity] || ctx.activity}, Sensitivity = ${SENSITIVITY_LABELS[ctx.sensitivity] || ctx.sensitivity}`,
    ctx.doseSummary ? `- Active Personal Dose Simulation: ${ctx.doseSummary}` : '',
    `- Next 12h Forecast: ${hourlyCompact}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildCivicPrompt(ctx: ChatContextPayload, format: CivicReportFormat): string {
  const timestamp = ctx.observedAtIso || new Date().toISOString();

  const formatInstruction =
    format === 'municipal_grievance'
      ? 'Draft a concise, formal municipal grievance / pollution control board complaint (with Subject line, Location/Coordinates/Timestamp block, Technical Evidence Summary citing the exact pollutant concentrations and ratio fingerprint, and 3 concrete immediate ward-level remediation requests such as water sprinkling, traffic diversion, or dust-cover enforcement).'
      : format === 'school_advisory'
        ? 'Draft a clear, calm, actionable School Principal / Outdoor Sports Advisory memo (with Subject, Timestamp & Ward Coordinates, AQI & Inhaled Risk summary, and specific indoor-recess / N95 / hydration guidance for students and asthmatic children).'
        : 'Draft a crisp, share-ready WhatsApp Resident / RWA Community Alert (easy to skim on mobile, includes exact ward, coordinates, timestamp, AQI, detected pollution cause, cleanest 2-hour window for errands, and 3 quick protective steps).';

  return [
    formatInstruction,
    '',
    'ONLY use the exact measured numbers below. Do not invent phone numbers, email addresses, or unverified readings. Leave [Ward Officer / Recipient] placeholders only where contact details belong.',
    '',
    `City & Ward: ${ctx.cityName} (${ctx.wardLabel})`,
    `Coordinates: ${ctx.coordinates}`,
    `Timestamp: ${timestamp}`,
    `US AQI: ${ctx.currentAqi} (${ctx.severityLabel})`,
    `Dominant Pollutant: ${ctx.dominantPollutant}`,
    `Pollutants: PM2.5=${ctx.pm25} µg/m³, PM10=${ctx.pm10} µg/m³ (PM10/PM2.5 ratio ${ctx.pm10ToPm25Ratio}), NO2=${ctx.no2} µg/m³, O3=${ctx.o3} µg/m³, UV=${ctx.uvIndex}`,
    `Meteorology: Wind ${ctx.windSpeedKmh} km/h, Relative Humidity ${ctx.relativeHumidityPct}%`,
    `Source Fingerprint: ${ctx.causePrimarySource} — ${ctx.causeSummary}`,
    `Cleanest 2h Window: ${ctx.bestWindowLabel} (Avg AQI ${ctx.bestWindowAqi}); Peak Window: ${ctx.peakWindowLabel} (Avg AQI ${ctx.peakWindowAqi})`,
  ].join('\n');
}

function isValidContext(ctx: unknown): ctx is ChatContextPayload {
  if (!ctx || typeof ctx !== 'object') return false;
  const c = ctx as Partial<ChatContextPayload>;
  return (
    typeof c.cityName === 'string' &&
    typeof c.currentAqi === 'number' &&
    typeof c.pm25 === 'number' &&
    Array.isArray(c.hourlySummary)
  );
}

function isPublicIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/, '').trim();
  const ver = net.isIP(clean);
  if (ver === 0) return false;
  if (ver === 4) {
    const parts = clean.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return false;
    if (parts[0] === 169 && parts[1] === 254) return false;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return false;
    if (parts[0] === 192 && parts[1] === 168) return false;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return false;
    return true;
  }
  const lower = clean.toLowerCase();
  if (lower === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
    return false;
  }
  return true;
}

function extractClientIp(req: Request): string | null {
  const candidates: string[] = [];
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string') {
    for (const part of xff.split(',')) {
      candidates.push(part.trim());
    }
  } else if (Array.isArray(xff)) {
    for (const entry of xff) {
      for (const part of entry.split(',')) {
        candidates.push(part.trim());
      }
    }
  }
  const xRealIp = req.headers['x-real-ip'];
  if (typeof xRealIp === 'string') candidates.push(xRealIp.trim());
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string') candidates.push(cfIp.trim());
  if (req.socket?.remoteAddress) candidates.push(req.socket.remoteAddress);

  for (const raw of candidates) {
    const normalized = raw.replace(/^::ffff:/, '').trim();
    if (isPublicIp(normalized)) {
      return normalized;
    }
  }
  return null;
}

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
          : `Unable to reach Gemini assistant (${errMessage}).`,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/my-location', async (req: Request, res: Response) => {
    const clientIp = extractClientIp(req);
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
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);

    if (
      Number.isNaN(lat) ||
      Number.isNaN(lon) ||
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
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to use the AI assistant.',
      });
      return;
    }

    const body = req.body as {
      messages?: IncomingMessage[];
      context?: unknown;
    };

    const messages = Array.isArray(body?.messages)
      ? body.messages
          .filter(
            (m): m is IncomingMessage =>
              Boolean(m) &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0
          )
          .slice(-10)
      : [];

    if (messages.length === 0) {
      res.status(400).json({ error: 'Please provide a question to ask the assistant.' });
      return;
    }

    if (!isValidContext(body?.context)) {
      res.status(400).json({ error: 'Missing live air quality context for grounded response.' });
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

    const systemInstruction = buildGroundedSystemPrompt(body.context);
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text.slice(0, 1000) }],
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
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate civic reports.',
      });
      return;
    }

    const body = req.body as {
      format?: CivicReportFormat;
      context?: unknown;
    };

    const format: CivicReportFormat =
      body?.format === 'school_advisory' || body?.format === 'resident_whatsapp'
        ? body.format
        : 'municipal_grievance';

    if (!isValidContext(body?.context)) {
      res.status(400).json({ error: 'Missing live air quality context for civic report generation.' });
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
    const prompt = buildCivicPrompt(body.context, format);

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
