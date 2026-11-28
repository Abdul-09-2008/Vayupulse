import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  ActivityType,
  ChatContextPayload,
  CityAirQualityData,
  CityLocation,
  DoseScenarioInput,
  SensitivityLevel,
  TimeFormat,
} from './types/airQuality';
import {
  CITY_PRESETS,
  buildImportantAlerts,
  buildProtectionChecklist,
  computeBestWindow,
  explainPollutionCause,
  findCleanestCityId,
  formatHour,
  getAqiSeverity,
  getDominantPollutant,
  simulatePersonalDose,
} from './utils/aqiLogic';
import { buildAllPresetFallbacks, buildFallbackCityData } from './utils/fallbackData';
import {
  detectIpLocation,
  fetchCityAirQuality,
  requestBrowserGeolocation,
  reverseGeocodeCoordinates,
} from './services/airQualityService';
import { TopBar } from './components/TopBar';
import { CitySelectorBar, type LocationNotice } from './components/CitySelectorBar';
import { HeroPulseSection } from './components/HeroPulseSection';
import { CommuteAdvisorSection } from './components/CommuteAdvisorSection';
import { ComparisonSection } from './components/ComparisonSection';
import { CivicActionSection } from './components/CivicActionSection';
import { MethodologyModal } from './components/MethodologyModal';
import { GeminiAssistantDrawer } from './components/GeminiAssistantDrawer';
import { PrivacyNoticeModal } from './components/PrivacyNoticeModal';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';

function isPrivacyPath(): boolean {
  if (typeof window === 'undefined') return false;
  const normalized = window.location.pathname.replace(/\/+$/, '');
  return normalized === '/privacy';
}

export default function App() {
  const [citiesData, setCitiesData] = useState<Record<string, CityAirQualityData>>(() =>
    buildAllPresetFallbacks()
  );
  const [selectedCity, setSelectedCity] = useState<CityLocation>(CITY_PRESETS[0]);
  const [myLocationCity, setMyLocationCity] = useState<CityLocation | null>(null);
  const [locationSource, setLocationSource] = useState<'gps' | 'ip' | null>(null);
  const [compareCityId, setCompareCityId] = useState<string>('chennai');
  const [activity, setActivity] = useState<ActivityType>('two_wheeler');
  const [sensitivity, setSensitivity] = useState<SensitivityLevel>('standard');
  const [timeFormat, setTimeFormat] = useState<TimeFormat>('24h');
  const [doseScenario, setDoseScenario] = useState<DoseScenarioInput>({
    maskType: 'none',
    commuteMode: 'two_wheeler',
    selectedHour24: null,
    durationMinutes: 45,
    sensitivity: 'standard',
  });
  const [isLoadingCity, setIsLoadingCity] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationNotice, setLocationNotice] = useState<LocationNotice | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState<boolean>(false);
  const [isStandalonePrivacy, setIsStandalonePrivacy] = useState<boolean>(() => isPrivacyPath());
  const [isMethodologyOpen, setIsMethodologyOpen] = useState<boolean>(false);

  useEffect(() => {
    const handlePopState = () => {
      setIsStandalonePrivacy(isPrivacyPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.title = isStandalonePrivacy
      ? 'Privacy Policy — VayuPulse'
      : 'VayuPulse — Urban Air Quality & Commute Advisor';
  }, [isStandalonePrivacy]);

  const navigateToPrivacyPage = useCallback(() => {
    setIsPrivacyOpen(false);
    setIsStandalonePrivacy(true);
    if (!isPrivacyPath()) {
      window.history.pushState({}, '', '/privacy');
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const navigateBackToMonitor = useCallback(() => {
    setIsStandalonePrivacy(false);
    if (isPrivacyPath()) {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const loadCityAndBenchmarks = useCallback(async (targetCity: CityLocation) => {
    setIsLoadingCity(true);
    try {
      const targetResult = await fetchCityAirQuality(targetCity);
      setCitiesData((prev) => ({
        ...prev,
        [targetCity.id]: targetResult,
      }));
    } finally {
      setIsLoadingCity(false);
    }
  }, []);

  const activateUserCity = useCallback(
    async (
      city: CityLocation,
      source: 'gps' | 'ip',
      notice: LocationNotice | null = null
    ) => {
      setMyLocationCity(city);
      setLocationSource(source);
      setSelectedCity(city);
      setLocationNotice(notice);
      await loadCityAndBenchmarks(city);
    },
    [loadCityAndBenchmarks]
  );

  const handleUseMyLocation = useCallback(async () => {
    setIsLocating(true);
    setLocationNotice(null);
    try {
      const coords = await requestBrowserGeolocation();
      const city = await reverseGeocodeCoordinates(coords.latitude, coords.longitude);
      setIsLocating(false);
      await activateUserCity(city, 'gps', null);
    } catch (err: unknown) {
      const errDetail =
        err instanceof Error
          ? err.message
          : 'Browser location access was blocked.';
      // Fallback to server/client IP-based city detection if browser geolocation fails
      const ipCity = await detectIpLocation();
      setIsLocating(false);
      if (ipCity) {
        await activateUserCity(ipCity, 'ip', {
          tone: 'info',
          text: `${errDetail} Using approximate IP location (${ipCity.name}) instead—search your exact city on the right if needed.`,
        });
      } else {
        setLocationNotice({
          tone: 'error',
          text: `${errDetail} Use the search box on the right to pick your city or coordinates.`,
        });
      }
    }
  }, [activateUserCity]);

  // Hydrate all 7 presets + detect user's own city automatically on initial mount
  useEffect(() => {
    let cancelled = false;
    async function initDashboard() {
      setIsLoadingCity(true);
      try {
        const presetPromise = Promise.all(CITY_PRESETS.map((city) => fetchCityAirQuality(city)));

        // Auto-detect user's own city silently (granted browser geolocation first, then IP location)
        let detectedCity: CityLocation | null = null;
        let detectedSource: 'gps' | 'ip' | null = null;
        try {
          if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
            const perm = await navigator.permissions.query({ name: 'geolocation' });
            if (perm.state === 'granted') {
              const coords = await requestBrowserGeolocation();
              detectedCity = await reverseGeocodeCoordinates(coords.latitude, coords.longitude);
              detectedSource = 'gps';
            }
          }
        } catch {
          // Ignore permissions API errors and continue to IP check
        }

        if (!detectedCity) {
          detectedCity = await detectIpLocation();
          if (detectedCity) detectedSource = 'ip';
        }

        const results = await presetPromise;
        if (cancelled) return;

        const map: Record<string, CityAirQualityData> = {};
        for (const res of results) {
          map[res.city.id] = res;
        }

        if (detectedCity && detectedSource) {
          const userCityData = await fetchCityAirQuality(detectedCity);
          if (!cancelled) {
            map[detectedCity.id] = userCityData;
            setMyLocationCity(detectedCity);
            setLocationSource(detectedSource);
            setSelectedCity(detectedCity);
            setCompareCityId(findCleanestCityId(map, detectedCity.id));
          }
        } else {
          setCompareCityId(findCleanestCityId(map, CITY_PRESETS[0].id));
        }

        if (!cancelled) {
          setCitiesData((prev) => ({ ...prev, ...map }));
        }
      } finally {
        if (!cancelled) setIsLoadingCity(false);
      }
    }
    void initDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectCity = (city: CityLocation) => {
    setLocationNotice(null);
    setSelectedCity(city);
    if (city.id === compareCityId) {
      setCompareCityId(findCleanestCityId(citiesData, city.id));
    }
    void loadCityAndBenchmarks(city);
  };

  const activeData = useMemo(() => {
    return citiesData[selectedCity.id] || buildFallbackCityData(selectedCity);
  }, [citiesData, selectedCity]);

  // Automatically roll forward when the selected city's local clock crosses the top of an hour
  useEffect(() => {
    const checkHourRollover = () => {
      if (isLoadingCity) return;
      const offsetSec = activeData.utcOffsetSeconds ?? 19800;
      const cityLocalHour = new Date(Date.now() + offsetSec * 1000).getUTCHours();
      if (activeData.current.hour24 !== cityLocalHour) {
        void loadCityAndBenchmarks(selectedCity);
      }
    };

    const intervalId = window.setInterval(checkHourRollover, 30000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkHourRollover();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [activeData.current.hour24, activeData.utcOffsetSeconds, isLoadingCity, loadCityAndBenchmarks, selectedCity]);

  const dominant = useMemo(
    () => getDominantPollutant(activeData.current),
    [activeData.current]
  );

  const bestWindow = useMemo(
    () => computeBestWindow(activeData.hourly24, activity, sensitivity, timeFormat),
    [activeData.hourly24, activity, sensitivity, timeFormat]
  );

  const checklist = useMemo(
    () => buildProtectionChecklist(activeData.current, activity, sensitivity, bestWindow),
    [activeData.current, activity, sensitivity, bestWindow]
  );

  const importantAlerts = useMemo(
    () =>
      buildImportantAlerts(
        activeData.current,
        dominant,
        bestWindow,
        checklist,
        sensitivity
      ),
    [activeData.current, dominant, bestWindow, checklist, sensitivity]
  );

  const cause = useMemo(
    () => explainPollutionCause(activeData.current),
    [activeData.current]
  );

  const doseSimulation = useMemo(
    () =>
      simulatePersonalDose(
        activeData.hourly24,
        bestWindow,
        { ...doseScenario, sensitivity },
        activity,
        timeFormat
      ),
    [activeData.hourly24, bestWindow, doseScenario, sensitivity, activity, timeFormat]
  );

  const chatContext: ChatContextPayload = useMemo(() => {
    const severity = getAqiSeverity(activeData.current.usAqi);
    return {
      cityName: activeData.city.name,
      wardLabel: activeData.city.wardLabel,
      coordinates: `${activeData.city.latitude.toFixed(2)}°N, ${activeData.city.longitude.toFixed(2)}°E`,
      observedAtIso: `${activeData.current.isoTime.slice(0, 10)} ${formatHour(activeData.current.hour24, timeFormat)} (${activeData.timezone} local)`,
      dataSource: activeData.source,
      currentAqi: Math.round(activeData.current.usAqi),
      severityLabel: severity.label,
      dominantPollutant: `${dominant.symbol} (${dominant.value} ${dominant.unit})`,
      pm25: activeData.current.pm25,
      pm10: activeData.current.pm10,
      no2: activeData.current.no2,
      o3: activeData.current.o3,
      uvIndex: activeData.current.uvIndex,
      windSpeedKmh: cause.fingerprint.windSpeedKmh,
      relativeHumidityPct: cause.fingerprint.relativeHumidityPct,
      pm10ToPm25Ratio: cause.fingerprint.pm10ToPm25Ratio,
      bestWindowLabel: bestWindow.windowLabel,
      bestWindowAqi: bestWindow.bestAvgAqi,
      peakWindowLabel: bestWindow.peakWindowLabel,
      peakWindowAqi: bestWindow.peakAvgAqi,
      exposureReductionPct: bestWindow.exposureReductionPct,
      activity,
      sensitivity,
      causePrimarySource: cause.primarySource,
      causeSummary: cause.summary,
      doseSummary: doseSimulation.summaryLine,
      hourlySummary: activeData.hourly24.map((h) => ({
        hour: formatHour(h.hour24, timeFormat),
        aqi: h.usAqi,
        pm25: h.pm25,
        no2: h.no2,
        o3: h.o3,
      })),
    };
  }, [activeData, dominant, bestWindow, activity, sensitivity, cause, doseSimulation, timeFormat]);

  if (isStandalonePrivacy) {
    return <PrivacyPolicyPage onBackToMonitor={navigateBackToMonitor} />;
  }

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#11161C]">
      <TopBar onOpenAssistant={() => setIsDrawerOpen(true)} />

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <CitySelectorBar
          selectedCity={selectedCity}
          myLocationCity={myLocationCity}
          locationSource={locationSource}
          onSelectCity={handleSelectCity}
          onUseMyLocation={() => void handleUseMyLocation()}
          onDismissLocationNotice={() => setLocationNotice(null)}
          isLocating={isLocating}
          locationNotice={locationNotice}
          isLoading={isLoadingCity}
        />

        <HeroPulseSection
          data={activeData}
          dominant={dominant}
          bestWindow={bestWindow}
          importantAlerts={importantAlerts}
          timeFormat={timeFormat}
          onChangeTimeFormat={setTimeFormat}
          isLoading={isLoadingCity}
          onRefresh={() => void loadCityAndBenchmarks(selectedCity)}
        />

        <CommuteAdvisorSection
          activity={activity}
          sensitivity={sensitivity}
          onChangeActivity={setActivity}
          onChangeSensitivity={setSensitivity}
          bestWindow={bestWindow}
          checklist={checklist}
          scenario={doseScenario}
          onChangeScenario={setDoseScenario}
          simulation={doseSimulation}
          hourly24={activeData.hourly24}
          currentHour24={activeData.current.hour24}
          timeFormat={timeFormat}
        />

        <ComparisonSection
          currentData={activeData}
          compareCityId={compareCityId}
          onChangeCompareCityId={setCompareCityId}
          allCitiesData={citiesData}
          cause={cause}
          timeFormat={timeFormat}
        />

        <CivicActionSection contextPayload={chatContext} />
      </main>

      <footer className="border-t border-[#E2E5E9] bg-[#F6F7F8]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-[#64748B] sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span>VayuPulse Urban Air Quality Monitor</span>
            <span aria-hidden="true">·</span>
            <span>Location is used only to fetch local AQI and is never stored.</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsMethodologyOpen(true)}
              className="font-medium text-[#11161C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Methodology
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setIsPrivacyOpen(true)}
              className="font-medium text-[#11161C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true">·</span>
            <span>Data source: Open-Meteo Air Quality &amp; Geocoding APIs</span>
          </div>
        </div>
      </footer>

      <GeminiAssistantDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        contextPayload={chatContext}
      />

      <PrivacyNoticeModal
        isOpen={isPrivacyOpen}
        onClose={() => setIsPrivacyOpen(false)}
        onOpenStandalonePage={navigateToPrivacyPage}
      />

      <MethodologyModal
        isOpen={isMethodologyOpen}
        onClose={() => setIsMethodologyOpen(false)}
      />
    </div>
  );
}
