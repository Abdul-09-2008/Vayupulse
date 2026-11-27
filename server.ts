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
  const hourlyCompact = (ctx.hourlySummary || [])
    .slice(0, 24)
    .map((h) => `${h.hour}: AQI ${h.aqi} (PM2.5 ${h.pm25}, NO2 ${h.no2}, O3 ${h.o3})`)
    .join(' | ');

  const activityLabel = ACTIVITY_LABELS[ctx.activity] || ctx.activity;
  const sensitivityLabel = SENSITIVITY_LABELS[ctx.sensitivity] || ctx.sensitivity;

  return [
    'You are VayuPulse Air Quality Advisor, an environmental health and urban air telemetry assistant.',
    'Always ground your answers directly in the live station telemetry and source fingerprint below. Cite exact numbers, units (µg/m³), ratios, wind speed, humidity, and hour windows from the data rather than giving vague generic advice.',
    'Keep answers concise, crisp, and actionable (2-4 short paragraphs or bullet points max unless asked to draft a civic alert).',
    '',
    '=== CURRENT STATION TELEMETRY ===',
    `Location: ${ctx.cityName} (${ctx.wardLabel}) [${ctx.coordinates}]`,
    `Observed Timestamp: ${ctx.observedAtIso || new Date().toISOString()}`,
    `Feed Mode: ${ctx.dataSource === 'live' ? 'Live Open-Meteo Air Quality & Weather Forecast' : 'Cached Local Station Baseline'}`,
    `Current US AQI: ${ctx.currentAqi} (${ctx.severityLabel})`,
    `Dominant Pollutant: ${ctx.dominantPollutant}`,
    `Current Concentrations: PM2.5 = ${ctx.pm25} µg/m³, PM10 = ${ctx.pm10} µg/m³, NO2 = ${ctx.no2} µg/m³, O3 = ${ctx.o3} µg/m³, UV Index = ${ctx.uvIndex}`,
    `Meteorology & Ratios: PM10/PM2.5 Ratio = ${ctx.pm10ToPm25Ratio}x, Wind Speed = ${ctx.windSpeedKmh} km/h, Relative Humidity = ${ctx.relativeHumidityPct}%`,
    '',
    '=== POLLUTION SOURCE FINGERPRINT ===',
    `Detected Source Fingerprint: ${ctx.causePrimarySource}`,
    `Diagnostic Explanation: ${ctx.causeSummary}`,
    '',
    '=== COMMUTE & PERSONAL DOSE PROFILE ===',
    `Selected Activity: ${activityLabel}`,
    `Sensitivity Profile: ${sensitivityLabel}`,
    `Cleanest 2-Hour Window Today: ${ctx.bestWindowLabel} (Avg AQI ${ctx.bestWindowAqi})`,
    `Peak Pollution Window Today: ${ctx.peakWindowLabel} (Avg AQI ${ctx.peakWindowAqi})`,
    `Estimated Exposure Reduction in Best Window: ${ctx.exposureReductionPct}%`,
    ctx.doseSummary ? `Current Simulated Dose: ${ctx.doseSummary}` : '',
    '',
    '=== NEXT 24H HOURLY TRAJECTORY ===',
    hourlyCompact || 'Hourly data unavailable.',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildCivicPrompt(ctx: ChatContextPayload, format: CivicReportFormat): string {
  const formatInstruction =
    format === 'municipal_grievance'
      ? 'Draft a formal, ready-to-submit municipal pollution grievance addressed to the Ward Officer / State Pollution Control Board. Include a clear Subject line, exact location & GPS coordinates, timestamp, live AQI and dominant pollutant reading, the detected source fingerprint (citing wind speed/humidity/ratios), and 3 specific ward-level enforcement asks (e.g., mechanized road sweeping/water sprinkling for road dust, traffic diversion/idling checks for vehicular exhaust, or anti-burning patrols for stagnant biomass smoke).'
      : format === 'school_advisory'
        ? 'Draft a concise, parent- and principal-ready School Air Quality Health Advisory suitable for email or school WhatsApp broadcast. Pre-fill the exact ward/city, timestamp, current US AQI, dominant pollutant, detected cause, whether outdoor PT/recess should be moved indoors, mask guidance for bus/commute travel, and the safer daytime window.'
        : 'Draft a crisp, actionable WhatsApp Resident / RWA Alert ready to forward in neighborhood groups. Pre-fill the ward/city, GPS coordinates, timestamp, US AQI, dominant pollutant, detected cause, and practical precautions for morning walkers, children, two-wheeler riders, and elderly residents.';

  return [
    formatInstruction,
    'Use plain, clear formatting (no markdown code fences). Keep it immediately copy-pasteable.',
    '',
    `City & Ward: ${ctx.cityName} — ${ctx.wardLabel}`,
    `Coordinates: ${ctx.coordinates}`,
    `Timestamp: ${ctx.observedAtIso || new Date().toISOString()}`,
    `US AQI: ${ctx.currentAqi} (${ctx.severityLabel})`,
    `Dominant Pollutant: ${ctx.dominantPollutant}`,
    `Pollutants: PM2.5 ${ctx.pm25} µg/m³, PM10 ${ctx.pm10} µg/m³ (PM10/PM2.5 = ${ctx.pm10ToPm25Ratio}x), NO2 ${ctx.no2} µg/m³, O3 ${ctx.o3} µg/m³`,
    `Weather: Wind ${ctx.windSpeedKmh} km/h, Humidity ${ctx.relativeHumidityPct}%, UV ${ctx.uvIndex}`,
    `Detected Pollution Fingerprint: ${ctx.causePrimarySource} — ${ctx.causeSummary}`,
    `Safest Daytime Slot: ${ctx.bestWindowLabel} (Avg AQI ${ctx.bestWindowAqi})`,
    `Worst Peak Window: ${ctx.peakWindowLabel} (Avg AQI ${ctx.peakWindowAqi})`,
  ].join('\n');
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

function isValidContext(ctx: unknown): ctx is ChatContextPayload {
  if (!ctx || typeof ctx !== 'object') return false;
  const record = ctx as Record<string, unknown>;
  return (
    typeof record.cityName === 'string' &&
    typeof record.currentAqi === 'number' &&
    typeof record.pm25 === 'number' &&
    typeof record.no2 === 'number'
  );
}

function isPublicIp(ip: string): boolean {
  const ipType = net.isIP(ip);
  if (ipType === 0) return false;
  const lower = ip.toLowerCase();
  if (
    lower === '::1' ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('fe80:') ||
    lower.startsWith('127.') ||
    lower.startsWith('10.') ||
    lower.startsWith('192.168.') ||
    lower.startsWith('169.254.') ||
    lower === '0.0.0.0'
  ) {
    return false;
  }
  if (lower.startsWith('172.')) {
    const secondOctet = Number.parseInt(lower.split('.')[1] || '', 10);
    if (secondOctet >= 16 && secondOctet <= 31) return false;
  }
  return true;
}

function extractClientIp(req: Request): string | null {
  const candidates: string[] = [];

  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string') candidates.push(cfIp);

  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string') candidates.push(realIp);

  const forwarded = req.headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwarded) ? forwarded.join(',') : forwarded;
  if (typeof rawForwarded === 'string') {
    for (const part of rawForwarded.split(',')) {
      candidates.push(part);
    }
  }

  if (req.socket.remoteAddress) {
    candidates.push(req.socket.remoteAddress);
  }

  for (const raw of candidates) {
    const cleaned = raw.trim().replace(/^::ffff:/, '');
    if (isPublicIp(cleaned)) {
      return cleaned;
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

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

    const body = req.body as { messages?: unknown; context?: unknown };
    if (!Array.isArray(body?.messages) || body.messages.length === 0 || body.messages.length > 20) {
      res.status(400).json({ error: 'Invalid chat message history provided.' });
      return;
    }

    if (!isValidContext(body.context)) {
      res.status(400).json({ error: 'Missing or invalid live city air quality telemetry context.' });
      return;
    }

    const sanitizedMessages: IncomingMessage[] = [];
    for (const msg of body.messages) {
      if (
        !msg ||
        typeof msg !== 'object' ||
        (msg.role !== 'user' && msg.role !== 'assistant') ||
        typeof msg.text !== 'string'
      ) {
        res.status(400).json({ error: 'Malformed message item.' });
        return;
      }
      const trimmed = msg.text.trim();
      if (!trimmed || trimmed.length > 2000) {
        res.status(400).json({ error: 'Message text must be between 1 and 2000 characters.' });
        return;
      }
      sanitizedMessages.push({ role: msg.role, text: trimmed });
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
    const contents = sanitizedMessages.map((m) => ({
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
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate civic reports.',
      });
      return;
    }

    const body = req.body as { format?: unknown; context?: unknown };
    const format: CivicReportFormat =
      body?.format === 'municipal_grievance' ||
      body?.format === 'school_advisory' ||
      body?.format === 'resident_whatsapp'
        ? body.format
        : 'municipal_grievance';

    if (!isValidContext(body?.context)) {
      res.status(400).json({ error: 'Missing or invalid live city air quality telemetry context.' });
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
