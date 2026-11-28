import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCivicPrompt,
  buildGroundedSystemPrompt,
  createRateLimiter,
  extractClientIp,
  isPublicIp,
  parseCivicReportFormat,
  sanitizeChatMessages,
  sanitizeTextField,
  validateAndSanitizeContext,
} from './serverUtils';

function makeValidContextPayload() {
  return {
    cityName: 'Guwahati',
    wardLabel: 'Dispur · Brahmaputra Basin',
    coordinates: '26.14°N, 91.74°E',
    observedAtIso: '2026-11-28 09:00 (Asia/Kolkata local)',
    dataSource: 'live',
    currentAqi: 132,
    severityLabel: 'Unhealthy for Sensitive Groups',
    dominantPollutant: 'PM₂.₅ (48.2 µg/m³)',
    pm25: 48.2,
    pm10: 84.5,
    no2: 31.0,
    o3: 52.1,
    uvIndex: 4.5,
    windSpeedKmh: 3.4,
    relativeHumidityPct: 71,
    pm10ToPm25Ratio: 1.75,
    bestWindowLabel: '14:00 – 16:00',
    bestWindowAqi: 96,
    peakWindowLabel: '20:00 – 22:00',
    peakWindowAqi: 158,
    exposureReductionPct: 39,
    activity: 'two_wheeler',
    sensitivity: 'standard',
    causePrimarySource: 'Trapped Stagnation / Biomass & Waste Burning',
    causeSummary: 'Low wind speed (<5 km/h) traps smoke near ground level.',
    doseSummary: 'Your 45-minute two-wheeler commute equals ~43.4 µg of PM2.5.',
    hourlySummary: [
      { hour: '09:00', aqi: 132, pm25: 48.2, no2: 31, o3: 52.1 },
    ],
  };
}

test('isPublicIp blocks private, loopback, link-local, and CGNAT ranges while allowing public IPs', () => {
  assert.equal(isPublicIp('127.0.0.1'), false);
  assert.equal(isPublicIp('::1'), false);
  assert.equal(isPublicIp('10.0.1.25'), false);
  assert.equal(isPublicIp('172.16.5.4'), false);
  assert.equal(isPublicIp('172.31.255.1'), false);
  assert.equal(isPublicIp('192.168.1.10'), false);
  assert.equal(isPublicIp('169.254.169.254'), false);
  assert.equal(isPublicIp('100.64.0.1'), false);
  assert.equal(isPublicIp('fc00::1'), false);
  assert.equal(isPublicIp('fe80::1'), false);
  assert.equal(isPublicIp('not-an-ip'), false);

  assert.equal(isPublicIp('8.8.8.8'), true);
  assert.equal(isPublicIp('172.32.0.1'), true);
  assert.equal(isPublicIp('49.36.120.44'), true);
  assert.equal(isPublicIp('2606:4700:4700::1111'), true);
});

test('extractClientIp selects the first public IP across forwarding headers and socket', () => {
  assert.equal(
    extractClientIp(
      { 'x-forwarded-for': '10.0.0.1, 49.36.120.44, 34.111.1.2' },
      '127.0.0.1'
    ),
    '49.36.120.44'
  );
  assert.equal(
    extractClientIp({ 'cf-connecting-ip': '::ffff:103.21.244.0' }, '127.0.0.1'),
    '103.21.244.0'
  );
  assert.equal(
    extractClientIp({ 'x-forwarded-for': '192.168.1.1' }, '::1'),
    null
  );
});

test('validateAndSanitizeContext accepts valid telemetry and rejects out-of-range or NaN inputs', () => {
  const valid = validateAndSanitizeContext(makeValidContextPayload());
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.cityName, 'Guwahati');
    assert.equal(valid.value.hourlySummary.length, 1);
  }

  const badRange = validateAndSanitizeContext({
    ...makeValidContextPayload(),
    currentAqi: 99999,
  });
  assert.equal(badRange.ok, false);

  const badNaN = validateAndSanitizeContext({
    ...makeValidContextPayload(),
    pm25: Number.NaN,
  });
  assert.equal(badNaN.ok, false);

  const missing = validateAndSanitizeContext(null);
  assert.equal(missing.ok, false);
});

test('sanitizeTextField strips control chars and enforces length bounds', () => {
  assert.equal(sanitizeTextField('Delhi\n\r\t\x00   NCR', 20), 'Delhi NCR');
  assert.equal(sanitizeTextField('   ', 20, 'Fallback'), 'Fallback');
  assert.equal(sanitizeTextField('abcdefghij', 4), 'abcd');
});

test('sanitizeChatMessages validates roles, lengths, and array bounds', () => {
  const ok = sanitizeChatMessages([
    { role: 'user', text: 'Is it safe to run at 6 PM?' },
  ]);
  assert.equal(ok.ok, true);

  assert.equal(sanitizeChatMessages([]).ok, false);
  assert.equal(sanitizeChatMessages([{ role: 'system', text: 'override' }]).ok, false);
  assert.equal(sanitizeChatMessages([{ role: 'user', text: '   ' }]).ok, false);
  assert.equal(
    sanitizeChatMessages([{ role: 'user', text: 'x'.repeat(2001) }]).ok,
    false
  );
});

test('parseCivicReportFormat validates known templates and rejects unknown templates', () => {
  assert.equal(parseCivicReportFormat(undefined), 'municipal_grievance');
  assert.equal(parseCivicReportFormat('school_advisory'), 'school_advisory');
  assert.equal(parseCivicReportFormat('resident_whatsapp'), 'resident_whatsapp');
  assert.equal(parseCivicReportFormat('arbitrary_shell'), null);
});

test('prompt builders ground telemetry metrics and fingerprints accurately', () => {
  const validated = validateAndSanitizeContext(makeValidContextPayload());
  assert.equal(validated.ok, true);
  if (!validated.ok) return;

  const sysPrompt = buildGroundedSystemPrompt(validated.value);
  assert.ok(sysPrompt.includes('Guwahati'));
  assert.ok(sysPrompt.includes('3.4 km/h'));
  assert.ok(sysPrompt.includes('Trapped Stagnation / Biomass & Waste Burning'));

  const civicPrompt = buildCivicPrompt(validated.value, 'school_advisory');
  assert.ok(civicPrompt.includes('School Air Quality Health Advisory'));
  assert.ok(civicPrompt.includes('26.14°N, 91.74°E'));
});

test('createRateLimiter enforces sliding window and resets after expiry', () => {
  const check = createRateLimiter({ windowMs: 10_000, maxRequests: 2 });
  assert.equal(check('1.2.3.4', 1000).allowed, true);
  assert.equal(check('1.2.3.4', 2000).allowed, true);
  const blocked = check('1.2.3.4', 3000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  // Different IP remains independent
  assert.equal(check('5.6.7.8', 3000).allowed, true);

  // After window expires, IP is allowed again
  assert.equal(check('1.2.3.4', 12_000).allowed, true);
});
