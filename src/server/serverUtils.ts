import net from 'node:net';
import { ACTIVITY_LABELS, SENSITIVITY_LABELS } from '../utils/aqiLogic';
import type {
  ActivityType,
  ChatContextPayload,
  CivicReportFormat,
  SensitivityLevel,
} from '../types/airQuality';

export interface IncomingChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const VALID_ACTIVITIES: ReadonlySet<ActivityType> = new Set([
  'outdoor_run',
  'two_wheeler',
  'walking_transit',
  'kids_elderly',
]);

const VALID_SENSITIVITIES: ReadonlySet<SensitivityLevel> = new Set([
  'standard',
  'sensitive',
]);

const VALID_CIVIC_FORMATS: ReadonlySet<CivicReportFormat> = new Set([
  'municipal_grievance',
  'school_advisory',
  'resident_whatsapp',
]);

/**
 * Strips ASCII control characters and collapses whitespace to mitigate prompt/log injection.
 */
export function sanitizeTextField(
  value: unknown,
  maxLength: number,
  fallback = ''
): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLength);
}

function asBoundedNumber(
  value: unknown,
  min: number,
  max: number,
  fallback?: number
): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback !== undefined ? fallback : null;
  }
  if (value < min || value > max) {
    return null;
  }
  return value;
}

/**
 * Validates and sanitizes incoming telemetry context before injecting into AI prompts.
 */
export function validateAndSanitizeContext(
  raw: unknown
): { ok: true; value: ChatContextPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Missing live city air quality telemetry context.' };
  }

  const r = raw as Record<string, unknown>;
  const cityName = sanitizeTextField(r.cityName, 80);
  const currentAqi = asBoundedNumber(r.currentAqi, 0, 1000);
  const pm25 = asBoundedNumber(r.pm25, 0, 2000);
  const no2 = asBoundedNumber(r.no2, 0, 1000);

  if (!cityName || currentAqi === null || pm25 === null || no2 === null) {
    return { ok: false, error: 'Invalid or out-of-range air quality telemetry values.' };
  }

  const pm10 = asBoundedNumber(r.pm10, 0, 3000, 0);
  const o3 = asBoundedNumber(r.o3, 0, 1000, 0);
  const uvIndex = asBoundedNumber(r.uvIndex, 0, 25, 0);
  const windSpeedKmh = asBoundedNumber(r.windSpeedKmh, 0, 250, 7.5);
  const relativeHumidityPct = asBoundedNumber(r.relativeHumidityPct, 0, 100, 55);
  const pm10ToPm25Ratio = asBoundedNumber(r.pm10ToPm25Ratio, 0, 100, 1.5);
  const bestWindowAqi = asBoundedNumber(r.bestWindowAqi, 0, 1000, currentAqi);
  const peakWindowAqi = asBoundedNumber(r.peakWindowAqi, 0, 1000, currentAqi);
  const exposureReductionPct = asBoundedNumber(r.exposureReductionPct, 0, 100, 0);

  if (
    pm10 === null ||
    o3 === null ||
    uvIndex === null ||
    windSpeedKmh === null ||
    relativeHumidityPct === null ||
    pm10ToPm25Ratio === null ||
    bestWindowAqi === null ||
    peakWindowAqi === null ||
    exposureReductionPct === null
  ) {
    return { ok: false, error: 'One or more pollutant or weather metrics are out of bounds.' };
  }

  const activity: ActivityType =
    typeof r.activity === 'string' && VALID_ACTIVITIES.has(r.activity as ActivityType)
      ? (r.activity as ActivityType)
      : 'two_wheeler';
  const sensitivity: SensitivityLevel =
    typeof r.sensitivity === 'string' && VALID_SENSITIVITIES.has(r.sensitivity as SensitivityLevel)
      ? (r.sensitivity as SensitivityLevel)
      : 'standard';

  const hourlySummary: ChatContextPayload['hourlySummary'] = [];
  if (Array.isArray(r.hourlySummary)) {
    for (const item of r.hourlySummary.slice(0, 24)) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      const hour = sanitizeTextField(entry.hour, 16);
      const aqi = asBoundedNumber(entry.aqi, 0, 1000);
      const hPm25 = asBoundedNumber(entry.pm25, 0, 2000);
      const hNo2 = asBoundedNumber(entry.no2, 0, 1000);
      const hO3 = asBoundedNumber(entry.o3, 0, 1000);
      if (hour && aqi !== null && hPm25 !== null && hNo2 !== null && hO3 !== null) {
        hourlySummary.push({ hour, aqi, pm25: hPm25, no2: hNo2, o3: hO3 });
      }
    }
  }

  return {
    ok: true,
    value: {
      cityName,
      wardLabel: sanitizeTextField(r.wardLabel, 120, 'Urban Station'),
      coordinates: sanitizeTextField(r.coordinates, 64, '0.00°N, 0.00°E'),
      observedAtIso: sanitizeTextField(r.observedAtIso, 80, new Date().toISOString()),
      dataSource: r.dataSource === 'live' ? 'live' : 'fallback',
      currentAqi,
      severityLabel: sanitizeTextField(r.severityLabel, 48, 'Moderate'),
      dominantPollutant: sanitizeTextField(r.dominantPollutant, 64, 'PM₂.₅'),
      pm25,
      pm10,
      no2,
      o3,
      uvIndex,
      windSpeedKmh,
      relativeHumidityPct,
      pm10ToPm25Ratio,
      bestWindowLabel: sanitizeTextField(r.bestWindowLabel, 48, '14:00 – 16:00'),
      bestWindowAqi,
      peakWindowLabel: sanitizeTextField(r.peakWindowLabel, 48, '19:00 – 21:00'),
      peakWindowAqi,
      exposureReductionPct,
      activity,
      sensitivity,
      causePrimarySource: sanitizeTextField(r.causePrimarySource, 120, 'Urban Baseline'),
      causeSummary: sanitizeTextField(r.causeSummary, 500, ''),
      doseSummary: sanitizeTextField(r.doseSummary, 350, '') || undefined,
      hourlySummary,
    },
  };
}

/**
 * Validates and sanitizes chat conversation turns.
 */
export function sanitizeChatMessages(
  rawMessages: unknown
): { ok: true; value: IncomingChatMessage[] } | { ok: false; error: string } {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > 20) {
    return { ok: false, error: 'Invalid chat message history provided.' };
  }

  const sanitized: IncomingChatMessage[] = [];
  for (const msg of rawMessages) {
    if (!msg || typeof msg !== 'object') {
      return { ok: false, error: 'Malformed message item.' };
    }
    const record = msg as Record<string, unknown>;
    if (
      (record.role !== 'user' && record.role !== 'assistant') ||
      typeof record.text !== 'string'
    ) {
      return { ok: false, error: 'Malformed message item.' };
    }
    const cleaned = record.text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
    if (!cleaned || cleaned.length > 2000) {
      return { ok: false, error: 'Message text must be between 1 and 2000 characters.' };
    }
    sanitized.push({ role: record.role, text: cleaned });
  }

  return { ok: true, value: sanitized };
}

export function parseCivicReportFormat(raw: unknown): CivicReportFormat | null {
  if (raw === undefined) return 'municipal_grievance';
  if (typeof raw === 'string' && VALID_CIVIC_FORMATS.has(raw as CivicReportFormat)) {
    return raw as CivicReportFormat;
  }
  return null;
}

/**
 * Checks whether an IP address is publicly routable (blocks loopback, private, link-local, CGNAT).
 */
export function isPublicIp(ip: string): boolean {
  const ipType = net.isIP(ip);
  if (ipType === 0) return false;
  const lower = ip.toLowerCase();
  if (
    lower === '::' ||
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
  if (lower.startsWith('100.')) {
    const secondOctet = Number.parseInt(lower.split('.')[1] || '', 10);
    if (secondOctet >= 64 && secondOctet <= 127) return false;
  }
  return true;
}

/**
 * Extracts the first publicly routable client IP from trusted forwarding headers or socket address.
 */
export function extractClientIp(
  headers: Record<string, string | string[] | undefined>,
  remoteAddress?: string | null
): string | null {
  const candidates: string[] = [];

  const cfIp = headers['cf-connecting-ip'];
  if (typeof cfIp === 'string') candidates.push(cfIp);

  const realIp = headers['x-real-ip'];
  if (typeof realIp === 'string') candidates.push(realIp);

  const forwarded = headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwarded) ? forwarded.join(',') : forwarded;
  if (typeof rawForwarded === 'string') {
    for (const part of rawForwarded.split(',')) {
      candidates.push(part);
    }
  }

  if (remoteAddress) {
    candidates.push(remoteAddress);
  }

  for (const raw of candidates) {
    const cleaned = raw.trim().replace(/^::ffff:/, '');
    if (isPublicIp(cleaned)) {
      return cleaned;
    }
  }
  return null;
}

export function buildGroundedSystemPrompt(ctx: ChatContextPayload): string {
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

export function buildCivicPrompt(ctx: ChatContextPayload, format: CivicReportFormat): string {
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

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxKeys?: number;
}

/**
 * In-memory sliding-window rate limiter keyed by client identifier.
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const { windowMs, maxRequests, maxKeys = 2000 } = options;
  const buckets = new Map<string, number[]>();

  return function checkLimit(key: string, nowMs = Date.now()): { allowed: boolean; retryAfterSec: number } {
    if (buckets.size >= maxKeys && !buckets.has(key)) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) {
        buckets.delete(oldestKey);
      }
    }

    const cutoff = nowMs - windowMs;
    const prev = buckets.get(key) ?? [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= maxRequests) {
      const retryAfterMs = Math.max(1000, active[0] + windowMs - nowMs);
      buckets.set(key, active);
      return { allowed: false, retryAfterSec: Math.ceil(retryAfterMs / 1000) };
    }

    active.push(nowMs);
    buckets.set(key, active);
    return { allowed: true, retryAfterSec: 0 };
  };
}
