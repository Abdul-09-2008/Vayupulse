import { CityAirQualityData, CityLocation, HourlyAirReading } from '../types/airQuality';
import { CITY_PRESETS } from './aqiLogic';

interface CityProfileSpec {
  baseAqi: number;
  ampAqi: number;
  pm25Base: number;
  pm10Base: number;
  no2Base: number;
  o3Base: number;
  uvPeak: number;
  windBaseKmh: number;
  humidityBasePct: number;
}

const CITY_PROFILES: Record<string, CityProfileSpec> = {
  delhi: {
    baseAqi: 182,
    ampAqi: 64,
    pm25Base: 108,
    pm10Base: 196,
    no2Base: 54,
    o3Base: 58,
    uvPeak: 6.2,
    windBaseKmh: 4.2,
    humidityBasePct: 48,
  },
  bengaluru: {
    baseAqi: 64,
    ampAqi: 24,
    pm25Base: 19,
    pm10Base: 41,
    no2Base: 28,
    o3Base: 62,
    uvPeak: 8.4,
    windBaseKmh: 11.5,
    humidityBasePct: 60,
  },
  mumbai: {
    baseAqi: 96,
    ampAqi: 30,
    pm25Base: 34,
    pm10Base: 76,
    no2Base: 36,
    o3Base: 64,
    uvPeak: 7.8,
    windBaseKmh: 14.2,
    humidityBasePct: 72,
  },
  guwahati: {
    baseAqi: 118,
    ampAqi: 42,
    pm25Base: 46,
    pm10Base: 88,
    no2Base: 26,
    o3Base: 52,
    uvPeak: 6.6,
    windBaseKmh: 4.4,
    humidityBasePct: 74,
  },
  chennai: {
    baseAqi: 52,
    ampAqi: 18,
    pm25Base: 14,
    pm10Base: 34,
    no2Base: 19,
    o3Base: 66,
    uvPeak: 8.8,
    windBaseKmh: 15.8,
    humidityBasePct: 76,
  },
  kolkata: {
    baseAqi: 144,
    ampAqi: 46,
    pm25Base: 62,
    pm10Base: 118,
    no2Base: 44,
    o3Base: 56,
    uvPeak: 7.1,
    windBaseKmh: 6.2,
    humidityBasePct: 68,
  },
  hyderabad: {
    baseAqi: 84,
    ampAqi: 28,
    pm25Base: 28,
    pm10Base: 64,
    no2Base: 31,
    o3Base: 68,
    uvPeak: 8.2,
    windBaseKmh: 9.8,
    humidityBasePct: 52,
  },
};

function buildHourlySeries(spec: CityProfileSpec, startDate: Date): HourlyAirReading[] {
  const result: HourlyAirReading[] = [];
  const baseMs = startDate.getTime();

  for (let offset = 0; offset < 24; offset++) {
    const dt = new Date(baseMs + offset * 3600 * 1000);
    const hour24 = dt.getHours();
    const hourLabel = `${String(hour24).padStart(2, '0')}:00`;

    // Bimodal diurnal urban curve: morning peak (~8:30) and evening peak (~20:30), cleaner early afternoon (~14:00)
    const morningBump = Math.exp(-Math.pow((hour24 - 8.5) / 2.6, 2));
    const eveningBump = Math.exp(-Math.pow((hour24 - 20.5) / 3.1, 2));
    const afternoonDip = Math.exp(-Math.pow((hour24 - 14.5) / 2.8, 2));

    const diurnalFactor = 0.55 * morningBump + 0.85 * eveningBump - 0.5 * afternoonDip;
    const usAqi = Math.max(18, Math.round(spec.baseAqi + spec.ampAqi * diurnalFactor));
    const pm25 = Number(Math.max(5, spec.pm25Base * (1 + 0.38 * diurnalFactor)).toFixed(1));
    const pm10 = Number(Math.max(12, spec.pm10Base * (1 + 0.34 * diurnalFactor)).toFixed(1));

    // NO2 strongly tracks morning & evening commute peaks
    const no2 = Number(
      Math.max(6, spec.no2Base * (0.72 + 0.62 * morningBump + 0.72 * eveningBump)).toFixed(1)
    );

    // Ozone & UV peak around 13:00 - 15:00
    const solarCurve = Math.max(0, Math.sin(((hour24 - 6) / 12) * Math.PI));
    const isDaylight = hour24 >= 6 && hour24 <= 18;
    const uvIndex = isDaylight ? Number((spec.uvPeak * solarCurve).toFixed(1)) : 0;
    const o3 = Number(
      Math.max(20, spec.o3Base * (0.65 + 0.7 * (isDaylight ? solarCurve : 0))).toFixed(1)
    );

    // Afternoon thermal mixing strengthens wind and drops relative humidity
    const windSpeedKmh = Number(
      Math.max(1.8, spec.windBaseKmh * (0.75 + 0.65 * afternoonDip)).toFixed(1)
    );
    const relativeHumidityPct = Math.round(
      Math.max(24, Math.min(95, spec.humidityBasePct - 18 * afternoonDip + 10 * eveningBump))
    );

    result.push({
      isoTime: dt.toISOString(),
      hourLabel,
      hour24,
      usAqi,
      pm25,
      pm10,
      no2,
      o3,
      uvIndex,
      windSpeedKmh,
      relativeHumidityPct,
    });
  }

  return result;
}

export function buildFallbackCityData(
  city: CityLocation,
  referenceDate = new Date()
): CityAirQualityData {
  const spec = CITY_PROFILES[city.id] ?? {
    baseAqi: 88,
    ampAqi: 26,
    pm25Base: 30,
    pm10Base: 62,
    no2Base: 28,
    o3Base: 60,
    uvPeak: 7.4,
    windBaseKmh: 8.5,
    humidityBasePct: 58,
  };

  const alignedHour = new Date(referenceDate);
  alignedHour.setMinutes(0, 0, 0);
  const hourly24 = buildHourlySeries(spec, alignedHour);

  return {
    city,
    source: 'fallback',
    fetchedAtIso: referenceDate.toISOString(),
    timezone: 'Asia/Kolkata',
    utcOffsetSeconds: -referenceDate.getTimezoneOffset() * 60,
    current: hourly24[0],
    hourly24,
  };
}

export function buildAllPresetFallbacks(referenceDate = new Date()): Record<string, CityAirQualityData> {
  const record: Record<string, CityAirQualityData> = {};
  for (const city of CITY_PRESETS) {
    record[city.id] = buildFallbackCityData(city, referenceDate);
  }
  return record;
}
