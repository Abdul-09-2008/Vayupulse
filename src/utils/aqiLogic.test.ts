import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildImportantAlerts,
  buildProtectionChecklist,
  computeBestWindow,
  explainPollutionCause,
  findCleanestCityId,
  formatHour,
  getAqiSeverity,
  getDominantPollutant,
  parseCoordinatesQuery,
  simulatePersonalDose,
} from './aqiLogic';
import { buildAllPresetFallbacks } from './fallbackData';
import { HourlyAirReading } from '../types/airQuality';

function makeReading(overrides: Partial<HourlyAirReading> & { hour24: number }): HourlyAirReading {
  return {
    isoTime: `2026-11-25T${String(overrides.hour24).padStart(2, '0')}:00:00Z`,
    hourLabel: `${String(overrides.hour24).padStart(2, '0')}:00`,
    usAqi: 80,
    pm25: 25,
    pm10: 50,
    no2: 20,
    o3: 50,
    uvIndex: 2,
    windSpeedKmh: 8.5,
    relativeHumidityPct: 58,
    ...overrides,
  };
}

test('getAqiSeverity maps US AQI thresholds accurately', () => {
  assert.equal(getAqiSeverity(35).level, 'good');
  assert.equal(getAqiSeverity(85).level, 'moderate');
  assert.equal(getAqiSeverity(135).level, 'sensitive');
  assert.equal(getAqiSeverity(185).level, 'unhealthy');
  assert.equal(getAqiSeverity(245).level, 'very_unhealthy');
  assert.equal(getAqiSeverity(245).colorHex, '#B91C1C');
  assert.equal(getAqiSeverity(350).level, 'hazardous');
  assert.equal(getAqiSeverity(350).textHex, '#7F1D1D');
});

test('getDominantPollutant identifies PM2.5 vs NO2 vs O3 correctly', () => {
  const pm25Driven = makeReading({ hour24: 8, pm25: 120, pm10: 140, no2: 30, o3: 40 });
  assert.equal(getDominantPollutant(pm25Driven).key, 'pm25');

  const no2Driven = makeReading({ hour24: 9, pm25: 12, pm10: 25, no2: 75, o3: 30 });
  assert.equal(getDominantPollutant(no2Driven).key, 'no2');

  const o3Driven = makeReading({ hour24: 14, pm25: 10, pm10: 20, no2: 12, o3: 150 });
  assert.equal(getDominantPollutant(o3Driven).key, 'o3');
});

test('computeBestWindow finds cleanest 2-hour slot and computes positive exposure reduction', () => {
  const series: HourlyAirReading[] = Array.from({ length: 24 }, (_, idx) => {
    const hour24 = (6 + idx) % 24;
    let usAqi = 120;
    if (hour24 === 14 || hour24 === 15) usAqi = 45;
    if (hour24 === 20 || hour24 === 21) usAqi = 210;
    return makeReading({ hour24, usAqi, pm25: usAqi * 0.45, no2: usAqi * 0.25 });
  });

  const result = computeBestWindow(series, 'walking_transit', 'standard');
  assert.equal(result.startLabel, '14:00');
  assert.equal(result.endLabel, '16:00');
  assert.equal(result.bestAvgAqi, 45);
  assert.equal(result.peakAvgAqi, 210);
  assert.ok(result.exposureReductionPct > 60);
  assert.equal(result.isAllDayHazardous, false);
});

test('computeBestWindow ignores unsafe late-night hours (21:00–04:00) and picks daytime slot', () => {
  const series: HourlyAirReading[] = Array.from({ length: 24 }, (_, idx) => {
    const hour24 = idx;
    let usAqi = 140;
    if (hour24 >= 21 || hour24 <= 4) usAqi = 20;
    if (hour24 === 11 || hour24 === 12) usAqi = 60;
    return makeReading({ hour24, usAqi, pm25: usAqi * 0.4, no2: usAqi * 0.2 });
  });

  const runWindow = computeBestWindow(series, 'outdoor_run', 'standard');
  assert.equal(runWindow.startLabel, '11:00');
  assert.equal(runWindow.endLabel, '13:00');

  const kidsWindow = computeBestWindow(series, 'kids_elderly', 'sensitive');
  assert.equal(kidsWindow.startLabel, '11:00');
  assert.equal(kidsWindow.endLabel, '13:00');

  const kidsWindow12h = computeBestWindow(series, 'kids_elderly', 'sensitive', '12h');
  assert.equal(kidsWindow12h.windowLabel, '11:00 AM – 1:00 PM');
  assert.equal(formatHour(0, '12h'), '12:00 AM');
  assert.equal(formatHour(12, '12h'), '12:00 PM');
  assert.equal(formatHour(17, '12h', true), '5 PM');
  assert.equal(formatHour(7, '24h'), '07:00');
});

test('buildProtectionChecklist elevates guidance for sensitive profile and high PM2.5', () => {
  const highPollutant = makeReading({ hour24: 19, usAqi: 160, pm25: 72, no2: 48 });
  const bestWindow = computeBestWindow([highPollutant, makeReading({ hour24: 20, usAqi: 140 })], 'outdoor_run', 'sensitive');

  const checklist = buildProtectionChecklist(highPollutant, 'outdoor_run', 'sensitive', bestWindow);
  assert.ok(checklist.some((item) => item.id === 'mask' && item.priority === 'critical'));
  assert.ok(checklist.some((item) => item.id === 'indoor-switch' && item.priority === 'critical'));
});

test('explainPollutionCause identifies traffic, low-humidity road dust, stagnant burning, and photochemical smog', () => {
  const traffic = makeReading({ hour24: 9, no2: 52, pm25: 55, pm10: 95 });
  const trafficCause = explainPollutionCause(traffic);
  assert.equal(trafficCause.primarySource, 'Vehicular Traffic Exhaust');
  assert.equal(trafficCause.fingerprint.ruleCode, 'vehicular_exhaust');

  const dust = makeReading({
    hour24: 15,
    no2: 18,
    pm25: 38,
    pm10: 130,
    relativeHumidityPct: 38,
  });
  const dustCause = explainPollutionCause(dust);
  assert.equal(dustCause.primarySource, 'Road Dust & Construction Resuspension');
  assert.equal(dustCause.fingerprint.ruleCode, 'road_dust');
  assert.ok(dustCause.fingerprint.pm10ToPm25Ratio > 3);

  const stagnant = makeReading({
    hour24: 13,
    no2: 24,
    pm25: 78,
    pm10: 105,
    windSpeedKmh: 3.1,
    relativeHumidityPct: 68,
  });
  const stagnantCause = explainPollutionCause(stagnant);
  assert.equal(stagnantCause.primarySource, 'Trapped Stagnation / Biomass & Waste Burning');
  assert.equal(stagnantCause.fingerprint.ruleCode, 'stagnation_biomass');

  const ozone = makeReading({ hour24: 14, no2: 20, pm25: 18, pm10: 36, o3: 112, uvIndex: 8.5 });
  const ozoneCause = explainPollutionCause(ozone);
  assert.equal(ozoneCause.primarySource, 'Photochemical Smog & Midday Ozone');
  assert.equal(ozoneCause.fingerprint.ruleCode, 'photochemical_smog');
});

test('simulatePersonalDose computes inhaled PM2.5, cigarettes, mask drop, and 24-hour departure selection', () => {
  const hourly = Array.from({ length: 24 }, (_, idx) => {
    const hour24 = (7 + idx) % 24;
    // 07:00 cleaner (PM2.5 24), 09:00 polluted (PM2.5 46.7), 23:00 (PM2.5 60)
    const pm25 = hour24 === 7 ? 24 : hour24 === 9 ? 46.7 : hour24 === 23 ? 60 : 35;
    const usAqi = hour24 === 7 ? 76 : hour24 === 9 ? 130 : hour24 === 23 ? 160 : 100;
    return makeReading({ hour24, usAqi, pm25 });
  });
  // Start array at 09:00 so current hour is 09:00
  const rotatedHourly = [...hourly.slice(2), ...hourly.slice(0, 2)];
  const bestWin = computeBestWindow(rotatedHourly, 'two_wheeler', 'standard', '12h');

  const noMask = simulatePersonalDose(
    rotatedHourly,
    bestWin,
    {
      maskType: 'none',
      commuteMode: 'two_wheeler',
      selectedHour24: null,
      durationMinutes: 45,
      sensitivity: 'standard',
    },
    'two_wheeler',
    '12h'
  );
  // 46.7 * 1.2 * 0.75 = 42.03 µg -> ~1.91 cigarettes
  assert.equal(noMask.targetHourLabel, '9:00 AM');
  assert.ok(noMask.inhaledPm25Ug >= 41.5 && noMask.inhaledPm25Ug <= 42.5);
  assert.ok(noMask.cigaretteEquivalent >= 1.85 && noMask.cigaretteEquivalent <= 1.95);

  const n95Mask = simulatePersonalDose(
    rotatedHourly,
    bestWin,
    {
      maskType: 'n95',
      commuteMode: 'two_wheeler',
      selectedHour24: null,
      durationMinutes: 45,
      sensitivity: 'standard',
    },
    'two_wheeler',
    '12h'
  );
  assert.ok(n95Mask.inhaledPm25Ug < noMask.inhaledPm25Ug * 0.1);
  assert.ok(n95Mask.safeOutdoorMinutesRemaining > noMask.safeOutdoorMinutesRemaining);
  assert.ok(n95Mask.dailyExposureScore < noMask.dailyExposureScore);

  const chosenMorning = simulatePersonalDose(
    rotatedHourly,
    bestWin,
    {
      maskType: 'none',
      commuteMode: 'two_wheeler',
      selectedHour24: 7,
      durationMinutes: 45,
      sensitivity: 'standard',
    },
    'two_wheeler',
    '12h'
  );
  assert.equal(chosenMorning.targetHourLabel, '7:00 AM');
  assert.ok(chosenMorning.inhaledPm25Ug < noMask.inhaledPm25Ug * 0.55);

  const chosenNight = simulatePersonalDose(
    rotatedHourly,
    bestWin,
    {
      maskType: 'none',
      commuteMode: 'two_wheeler',
      selectedHour24: 23,
      durationMinutes: 45,
      sensitivity: 'standard',
    },
    'two_wheeler',
    '12h'
  );
  assert.equal(chosenNight.targetHourLabel, '11:00 PM');
  assert.ok(chosenNight.inhaledPm25Ug > noMask.inhaledPm25Ug);
});

test('fallback dataset provides all 7 cities and cleanest city lookup excludes current', () => {
  const all = buildAllPresetFallbacks(new Date('2026-11-25T08:00:00Z'));
  assert.equal(Object.keys(all).length, 7);
  const cleanestExceptDelhi = findCleanestCityId(all, 'delhi');
  assert.equal(cleanestExceptDelhi, 'chennai');
});

test('parseCoordinatesQuery parses valid coordinates and rejects invalid ranges', () => {
  assert.deepEqual(parseCoordinatesQuery('28.6139, 77.2090'), { latitude: 28.6139, longitude: 77.209 });
  assert.equal(parseCoordinatesQuery('99.5, 77.2'), null);
  assert.equal(parseCoordinatesQuery('Pune'), null);
});

test('buildImportantAlerts highlights critical warnings for unhealthy air and stays empty for good air', () => {
  const high = makeReading({ hour24: 8, usAqi: 205, pm25: 135, pm10: 170, no2: 58 });
  const highDom = getDominantPollutant(high);
  const highWin = computeBestWindow([high, makeReading({ hour24: 9, usAqi: 195, pm25: 120 })], 'outdoor_run', 'standard');
  const highChecklist = buildProtectionChecklist(high, 'outdoor_run', 'standard', highWin);
  const highAlerts = buildImportantAlerts(high, highDom, highWin, highChecklist, 'standard');

  assert.ok(highAlerts.length >= 3);
  assert.ok(highAlerts.some((a) => a.id === 'aqi-alert'));
  assert.ok(highAlerts.some((a) => a.id === 'all-day-warning'));
  assert.ok(highAlerts.some((a) => a.id === 'critical-mask'));

  const clean = makeReading({ hour24: 8, usAqi: 32, pm25: 7.5, pm10: 15, no2: 12, uvIndex: 2 });
  const cleanDom = getDominantPollutant(clean);
  const cleanWin = computeBestWindow([clean, makeReading({ hour24: 9, usAqi: 35, pm25: 8 })], 'outdoor_run', 'standard');
  const cleanChecklist = buildProtectionChecklist(clean, 'outdoor_run', 'standard', cleanWin);
  const cleanAlerts = buildImportantAlerts(clean, cleanDom, cleanWin, cleanChecklist, 'standard');

  assert.equal(cleanAlerts.length, 0);
});

test('edge cases: short series, zero concentrations, hour wrap-around, and AC car cabin shelter', () => {
  const emptyWin = computeBestWindow([], 'walking_transit', 'standard');
  assert.equal(emptyWin.bestAvgAqi, 0);
  assert.equal(emptyWin.exposureReductionPct, 0);

  assert.equal(formatHour(-1, '24h'), '23:00');
  assert.equal(formatHour(25, '24h'), '01:00');

  const zeroPmCause = explainPollutionCause(
    makeReading({ hour24: 12, pm25: 0, pm10: 0, no2: 5, o3: 30, windSpeedKmh: 16 })
  );
  assert.equal(zeroPmCause.fingerprint.ruleCode, 'urban_baseline');
  assert.equal(zeroPmCause.fingerprint.pm10ToPm25Ratio, 2);

  const series = [makeReading({ hour24: 9, usAqi: 165, pm25: 70 }), makeReading({ hour24: 10, usAqi: 140, pm25: 55 })];
  const bestWin = computeBestWindow(series, 'two_wheeler', 'sensitive');

  const acCarDose = simulatePersonalDose(
    series,
    bestWin,
    {
      maskType: 'surgical',
      commuteMode: 'ac_car',
      selectedHour24: 9,
      durationMinutes: 60,
      sensitivity: 'sensitive',
    },
    'two_wheeler',
    '24h'
  );
  assert.equal(acCarDose.breathingRateM3Hr, 0.5);
  assert.equal(acCarDose.cabinReductionPct, 55);
  assert.equal(acCarDose.maskReductionPct, 45);
  // 70 * (1 - 0.55) * (1 - 0.45) = 17.325 -> 17.3 µg/m³ * 0.5 * 1h = 8.7 µg
  assert.ok(acCarDose.inhaledPm25Ug >= 8.4 && acCarDose.inhaledPm25Ug <= 9.0);

  assert.deepEqual(parseCoordinatesQuery('-90, 180'), { latitude: -90, longitude: 180 });
  assert.equal(parseCoordinatesQuery('28.6, 180.1'), null);
});
