import { CityAirQualityData, CityLocation, HourlyAirReading } from '../types/airQuality';
import { buildFallbackCityData } from '../utils/fallbackData';

export interface OpenMeteoAirResponse {
  timezone?: string;
  utc_offset_seconds?: number;
  hourly?: {
    time?: string[];
    us_aqi?: Array<number | null>;
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    nitrogen_dioxide?: Array<number | null>;
    ozone?: Array<number | null>;
    uv_index?: Array<number | null>;
  };
}

export interface OpenMeteoWeatherResponse {
  hourly?: {
    time?: string[];
    wind_speed_10m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
  };
}

interface OpenMeteoGeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  admin2?: string;
}

export function parseOpenMeteoHourly(
  payload: OpenMeteoAirResponse,
  weatherPayload?: OpenMeteoWeatherResponse | null,
  nowEpochMs: number = Date.now()
): HourlyAirReading[] {
  const hourly = payload.hourly;
  if (!hourly || !Array.isArray(hourly.time) || hourly.time.length === 0) {
    return [];
  }

  const weatherByTime = new Map<string, { wind: number; humidity: number }>();
  const wTimes = weatherPayload?.hourly?.time;
  if (Array.isArray(wTimes)) {
    for (let j = 0; j < wTimes.length; j++) {
      const windVal = weatherPayload?.hourly?.wind_speed_10m?.[j];
      const humVal = weatherPayload?.hourly?.relative_humidity_2m?.[j];
      weatherByTime.set(wTimes[j], {
        wind: typeof windVal === 'number' ? Number(windVal.toFixed(1)) : 7.5,
        humidity: typeof humVal === 'number' ? Math.round(humVal) : 55,
      });
    }
  }

  const times = hourly.time;
  const nowUtcSeconds = Math.floor(nowEpochMs / 1000);
  const offsetSec = typeof payload.utc_offset_seconds === 'number' ? payload.utc_offset_seconds : 19800;
  // Convert current UTC epoch into target city's local ISO prefix YYYY-MM-DDTHH
  const cityLocalDate = new Date((nowUtcSeconds + offsetSec) * 1000);
  const currentLocalPrefix = cityLocalDate.toISOString().slice(0, 13);

  let startIndex = times.findIndex((t) => t.slice(0, 13) >= currentLocalPrefix);
  if (startIndex < 0) startIndex = 0;

  const sliced: HourlyAirReading[] = [];
  for (let i = startIndex; i < Math.min(times.length, startIndex + 24); i++) {
    const isoTime = times[i];
    const hourStr = isoTime.slice(11, 13);
    const hour24 = Number.parseInt(hourStr, 10) || 0;
    const hourLabel = `${String(hour24).padStart(2, '0')}:00`;

    const usAqi = Math.max(0, Math.round(hourly.us_aqi?.[i] ?? 50));
    const pm25 = Number((hourly.pm2_5?.[i] ?? 15).toFixed(1));
    const pm10 = Number((hourly.pm10?.[i] ?? 30).toFixed(1));
    const no2 = Number((hourly.nitrogen_dioxide?.[i] ?? 18).toFixed(1));
    const o3 = Number((hourly.ozone?.[i] ?? 45).toFixed(1));
    const uvIndex = Number((hourly.uv_index?.[i] ?? 0).toFixed(1));
    const matchedWeather = weatherByTime.get(isoTime);

    sliced.push({
      isoTime,
      hourLabel,
      hour24,
      usAqi,
      pm25,
      pm10,
      no2,
      o3,
      uvIndex,
      windSpeedKmh: matchedWeather?.wind ?? 7.5,
      relativeHumidityPct: matchedWeather?.humidity ?? 55,
    });
  }

  return sliced;
}

export async function fetchCityAirQuality(city: CityLocation): Promise<CityAirQualityData> {
  const airUrl = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  airUrl.searchParams.set('latitude', String(city.latitude));
  airUrl.searchParams.set('longitude', String(city.longitude));
  airUrl.searchParams.set(
    'hourly',
    'us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,uv_index'
  );
  airUrl.searchParams.set('timezone', 'auto');
  airUrl.searchParams.set('forecast_days', '2');

  const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
  weatherUrl.searchParams.set('latitude', String(city.latitude));
  weatherUrl.searchParams.set('longitude', String(city.longitude));
  weatherUrl.searchParams.set('hourly', 'wind_speed_10m,relative_humidity_2m');
  weatherUrl.searchParams.set('timezone', 'auto');
  weatherUrl.searchParams.set('forecast_days', '2');

  try {
    const [airResponse, weatherResult] = await Promise.all([
      fetch(airUrl.toString(), { signal: AbortSignal.timeout(6500) }),
      fetch(weatherUrl.toString(), { signal: AbortSignal.timeout(5000) })
        .then(async (res) => (res.ok ? ((await res.json()) as OpenMeteoWeatherResponse) : null))
        .catch(() => null),
    ]);

    if (!airResponse.ok) {
      throw new Error(`Open-Meteo HTTP ${airResponse.status}`);
    }
    const json = (await airResponse.json()) as OpenMeteoAirResponse;
    const hourly24 = parseOpenMeteoHourly(json, weatherResult);
    if (hourly24.length < 2) {
      throw new Error('Incomplete hourly forecast returned by Open-Meteo');
    }

    return {
      city,
      source: 'live',
      fetchedAtIso: new Date().toISOString(),
      timezone: json.timezone || 'Asia/Kolkata',
      utcOffsetSeconds: typeof json.utc_offset_seconds === 'number' ? json.utc_offset_seconds : 19800,
      current: hourly24[0],
      hourly24,
    };
  } catch {
    return buildFallbackCityData(city);
  }
}

export async function searchLocationsByName(query: string): Promise<CityLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', trimmed);
  url.searchParams.set('count', '6');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`Geocoding HTTP ${response.status}`);
  }
  const data = (await response.json()) as { results?: OpenMeteoGeocodingResult[] };
  if (!Array.isArray(data.results)) return [];

  return data.results.map((item) => ({
    id: `custom-${item.id}`,
    name: item.name,
    wardLabel: [item.admin2, item.admin1, item.country].filter(Boolean).slice(0, 2).join(' · ') || 'Custom Locality',
    state: item.admin1 || item.country || 'Custom',
    latitude: Number(item.latitude.toFixed(4)),
    longitude: Number(item.longitude.toFixed(4)),
    isPreset: false,
  }));
}

export function buildIpCityLocation(params: {
  city: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
}): CityLocation {
  const lat = Number(params.latitude.toFixed(4));
  const lon = Number(params.longitude.toFixed(4));
  return {
    id: `my-ip-${lat.toFixed(2)}-${lon.toFixed(2)}`,
    name: params.city,
    wardLabel:
      [params.region, params.country].filter(Boolean).join(' · ') || 'Your Detected City',
    state: params.region || params.country || 'Your Location',
    latitude: lat,
    longitude: lon,
    isPreset: false,
  };
}

export async function detectIpLocation(): Promise<CityLocation | null> {
  // 1. Try server-side IP lookup (uses incoming proxy headers when available)
  try {
    const response = await fetch('/api/my-location', {
      signal: AbortSignal.timeout(3500),
    });
    if (response.ok) {
      const data = (await response.json()) as {
        detected?: boolean;
        city?: string;
        region?: string;
        country?: string;
        latitude?: number;
        longitude?: number;
      };
      if (
        data.detected &&
        data.city &&
        typeof data.latitude === 'number' &&
        typeof data.longitude === 'number'
      ) {
        return buildIpCityLocation({
          city: data.city,
          region: data.region,
          country: data.country,
          latitude: data.latitude,
          longitude: data.longitude,
        });
      }
    }
  } catch {
    // Continue to browser-side IP lookup
  }

  // 2. Fallback directly from browser (uses the user's real public ISP IP even behind local/cloud proxies)
  try {
    const res = await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(3500) });
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        city?: string;
        region?: string;
        country?: string;
        latitude?: number;
        longitude?: number;
      };
      if (
        data.success &&
        data.city &&
        typeof data.latitude === 'number' &&
        typeof data.longitude === 'number'
      ) {
        return buildIpCityLocation({
          city: data.city,
          region: data.region,
          country: data.country,
          latitude: data.latitude,
          longitude: data.longitude,
        });
      }
    }
  } catch {
    // Try secondary browser IP lookup
  }

  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        city?: string;
        region?: string;
        country?: string;
        latitude?: string | number;
        longitude?: string | number;
      };
      const lat = Number(data.latitude);
      const lon = Number(data.longitude);
      if (data.city && Number.isFinite(lat) && Number.isFinite(lon)) {
        return buildIpCityLocation({
          city: data.city,
          region: data.region,
          country: data.country,
          latitude: lat,
          longitude: lon,
        });
      }
    }
  } catch {
    // Ignore secondary failure
  }

  return null;
}

export async function reverseGeocodeCoordinates(
  latitude: number,
  longitude: number
): Promise<CityLocation> {
  const lat = Number(latitude.toFixed(4));
  const lon = Number(longitude.toFixed(4));
  const fallbackName = `My Location (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;

  try {
    const url = `/api/reverse-geocode?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      const data = (await response.json()) as {
        found?: boolean;
        city?: string;
        locality?: string;
        state?: string;
        country?: string;
      };

      if (data.found && data.city) {
        const wardParts = [
          data.locality && data.locality !== data.city ? data.locality : null,
          data.state,
          data.country,
        ].filter(Boolean);

        return {
          id: `my-gps-${lat.toFixed(2)}-${lon.toFixed(2)}`,
          name: data.city,
          wardLabel: wardParts.slice(0, 2).join(' · ') || 'Your Current Location',
          state: data.state || data.country || 'Your Location',
          latitude: lat,
          longitude: lon,
          isPreset: false,
        };
      }
    }
  } catch {
    // Fall through to client-side BigDataCloud lookup
  }

  try {
    const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lon))}&localityLanguage=en`;
    const bdcRes = await fetch(bdcUrl, { signal: AbortSignal.timeout(4000) });
    if (bdcRes.ok) {
      const bdc = (await bdcRes.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryName?: string;
      };
      const city = bdc.city || bdc.locality || bdc.principalSubdivision || '';
      if (city) {
        const wardParts = [
          bdc.locality && bdc.locality !== city ? bdc.locality : null,
          bdc.principalSubdivision,
          bdc.countryName,
        ].filter(Boolean);
        return {
          id: `my-gps-${lat.toFixed(2)}-${lon.toFixed(2)}`,
          name: city,
          wardLabel: wardParts.slice(0, 2).join(' · ') || 'Your Current Location',
          state: bdc.principalSubdivision || bdc.countryName || 'Your Location',
          latitude: lat,
          longitude: lon,
          isPreset: false,
        };
      }
    }
  } catch {
    // Fall back to coordinate label
  }

  return {
    id: `my-gps-${lat.toFixed(2)}-${lon.toFixed(2)}`,
    name: fallbackName,
    wardLabel: `Your Coordinates · ${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`,
    state: 'Your Location',
    latitude: lat,
    longitude: lon,
    isPreset: false,
  };
}

export function requestBrowserGeolocation(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (err) => {
        const rawMsg = (err.message || '').toLowerCase();
        if (rawMsg.includes('permissions policy') || rawMsg.includes('disallowed')) {
          reject(
            new Error(
              'Exact GPS is blocked by the preview frame policy. Open the app in a full tab or search your city manually.'
            )
          );
        } else if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              'Location permission was blocked in your browser. Allow location access in the address bar or search your city.'
            )
          );
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Location request timed out. Try again or search your city.'));
        } else {
          reject(new Error('Browser location is unavailable right now. Try searching your city.'));
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 9000,
        maximumAge: 300000,
      }
    );
  });
}
