import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIpCityLocation,
  parseOpenMeteoHourly,
  type OpenMeteoAirResponse,
  type OpenMeteoWeatherResponse,
} from './airQualityService';

test('parseOpenMeteoHourly aligns forecast to city local hour and joins weather telemetry', () => {
  const times = Array.from({ length: 30 }, (_, idx) => {
    const day = idx < 24 ? '2026-11-28' : '2026-11-29';
    const hr = String(idx % 24).padStart(2, '0');
    return `${day}T${hr}:00`;
  });

  const airPayload: OpenMeteoAirResponse = {
    timezone: 'Asia/Kolkata',
    utc_offset_seconds: 19800, // UTC+05:30
    hourly: {
      time: times,
      us_aqi: times.map((_, idx) => 80 + idx),
      pm2_5: times.map((_, idx) => (idx === 9 ? null : 24.5 + idx * 0.5)),
      pm10: times.map((_, idx) => 55 + idx),
      nitrogen_dioxide: times.map((_, idx) => (idx === 9 ? null : 30 + idx * 0.2)),
      ozone: times.map(() => 48.2),
      uv_index: times.map(() => 3.4),
    },
  };

  const weatherPayload: OpenMeteoWeatherResponse = {
    hourly: {
      time: times,
      wind_speed_10m: times.map((_, idx) => (idx === 9 ? 4.2 : 9.1)),
      relative_humidity_2m: times.map((_, idx) => (idx === 9 ? 67 : 52)),
    },
  };

  // 03:45 UTC + 05:30 = 09:15 IST -> starts at 2026-11-28T09:00
  const nowMs = Date.parse('2026-11-28T03:45:00Z');
  const parsed = parseOpenMeteoHourly(airPayload, weatherPayload, nowMs);

  assert.equal(parsed.length, 21); // indices 9..29
  assert.equal(parsed[0].hour24, 9);
  assert.equal(parsed[0].hourLabel, '09:00');
  assert.equal(parsed[0].pm25, 15); // null fallback default
  assert.equal(parsed[0].no2, 18); // null fallback default
  assert.equal(parsed[0].windSpeedKmh, 4.2);
  assert.equal(parsed[0].relativeHumidityPct, 67);
  assert.equal(parsed[1].hour24, 10);
  assert.equal(parsed[1].windSpeedKmh, 9.1);
});

test('parseOpenMeteoHourly returns empty array when hourly payload is missing or empty', () => {
  assert.deepEqual(parseOpenMeteoHourly({}), []);
  assert.deepEqual(parseOpenMeteoHourly({ hourly: { time: [] } }), []);
});

test('buildIpCityLocation formats coordinates and ward metadata cleanly', () => {
  const city = buildIpCityLocation({
    city: 'Guwahati',
    region: 'Assam',
    country: 'India',
    latitude: 26.144512,
    longitude: 91.736234,
  });

  assert.equal(city.name, 'Guwahati');
  assert.equal(city.wardLabel, 'Assam · India');
  assert.equal(city.state, 'Assam');
  assert.equal(city.latitude, 26.1445);
  assert.equal(city.longitude, 91.7362);
  assert.equal(city.isPreset, false);
});
