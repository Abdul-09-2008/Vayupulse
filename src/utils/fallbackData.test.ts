import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAllPresetFallbacks, buildFallbackCityData } from './fallbackData';
import { CITY_PRESETS } from './aqiLogic';

test('buildAllPresetFallbacks generates valid 24-hour curves for all 7 preset cities', () => {
  const refDate = new Date('2026-11-28T06:30:00Z');
  const map = buildAllPresetFallbacks(refDate);

  assert.equal(Object.keys(map).length, CITY_PRESETS.length);
  for (const preset of CITY_PRESETS) {
    const data = map[preset.id];
    assert.ok(data, `Missing fallback entry for ${preset.id}`);
    assert.equal(data.source, 'fallback');
    assert.equal(data.hourly24.length, 24);
    assert.equal(data.current.isoTime, data.hourly24[0].isoTime);

    for (const reading of data.hourly24) {
      assert.ok(reading.hour24 >= 0 && reading.hour24 <= 23);
      assert.ok(reading.usAqi >= 18);
      assert.ok(reading.pm25 >= 5);
      assert.ok(reading.pm10 >= 12);
      assert.ok(reading.no2 >= 6);
      assert.ok(reading.o3 >= 20);
      assert.ok(reading.windSpeedKmh >= 1.8);
      assert.ok(reading.relativeHumidityPct >= 24 && reading.relativeHumidityPct <= 95);
    }
  }
});

test('buildFallbackCityData handles custom non-preset coordinates cleanly', () => {
  const customCity = {
    id: 'custom-pune',
    name: 'Pune',
    wardLabel: 'Shivajinagar · Maharashtra',
    state: 'Maharashtra',
    latitude: 18.5204,
    longitude: 73.8567,
    isPreset: false,
  };

  const data = buildFallbackCityData(customCity, new Date('2026-11-28T09:42:00Z'));
  assert.equal(data.city.name, 'Pune');
  assert.equal(data.source, 'fallback');
  assert.equal(data.hourly24.length, 24);
  assert.equal(data.hourly24[0].isoTime.slice(14, 19), '00:00');
});
