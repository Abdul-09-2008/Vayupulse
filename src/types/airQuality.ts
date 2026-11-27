export interface CityLocation {
  id: string;
  name: string;
  wardLabel: string;
  state: string;
  latitude: number;
  longitude: number;
  isPreset?: boolean;
}

export interface HourlyAirReading {
  isoTime: string;
  hourLabel: string;
  hour24: number;
  usAqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  uvIndex: number;
  windSpeedKmh: number;
  relativeHumidityPct: number;
}

export interface CityAirQualityData {
  city: CityLocation;
  source: 'live' | 'fallback';
  fetchedAtIso: string;
  timezone: string;
  utcOffsetSeconds?: number;
  current: HourlyAirReading;
  hourly24: HourlyAirReading[];
}

export type ActivityType =
  | 'outdoor_run'
  | 'two_wheeler'
  | 'walking_transit'
  | 'kids_elderly';

export type SensitivityLevel = 'standard' | 'sensitive';

export type TimeFormat = '12h' | '24h';

export type MaskType = 'none' | 'surgical' | 'n95';

export type CommuteMode = 'two_wheeler' | 'ac_car' | 'metro_walk';

export type CivicReportFormat = 'municipal_grievance' | 'school_advisory' | 'resident_whatsapp';

export interface DoseScenarioInput {
  maskType: MaskType;
  commuteMode: CommuteMode;
  selectedHour24: number | null;
  durationMinutes: number;
  sensitivity: SensitivityLevel;
}

export interface DoseSimulationResult {
  targetHourLabel: string;
  targetAqi: number;
  ambientPm25: number;
  effectivePm25: number;
  breathingRateM3Hr: number;
  maskReductionPct: number;
  cabinReductionPct: number;
  inhaledPm25Ug: number;
  cigaretteEquivalent: number;
  lungLoadPct: number;
  dailyExposureScore: number;
  exposureLevelLabel: 'Low' | 'Moderate' | 'High' | 'Severe';
  safeOutdoorMinutesRemaining: number;
  bestWindowDoseUg: number;
  shiftToBestSavingsPct: number;
  summaryLine: string;
}

export interface AqiSeverityInfo {
  level: 'good' | 'moderate' | 'sensitive' | 'unhealthy' | 'very_unhealthy' | 'hazardous';
  label: string;
  shortLabel: string;
  colorHex: string;
  surfaceTint: string;
  borderTint: string;
  textHex: string;
  summary: string;
}

export interface DominantPollutantInfo {
  key: 'pm25' | 'pm10' | 'no2' | 'o3';
  symbol: string;
  name: string;
  value: number;
  unit: string;
  guidelineValue: number;
  guidelineLabel: string;
  guidelineRatio: number;
  explanation: string;
}

export interface BestWindowResult {
  startIndex: number;
  endIndex: number;
  startLabel: string;
  endLabel: string;
  windowLabel: string;
  bestAvgAqi: number;
  bestAvgPm25: number;
  peakWindowLabel: string;
  peakAvgAqi: number;
  exposureReductionPct: number;
  isAllDayHazardous: boolean;
  recommendationNote: string;
}

export interface ProtectionChecklistItem {
  id: string;
  priority: 'critical' | 'recommended' | 'routine';
  action: string;
  rationale: string;
}

export interface SourceFingerprintMetrics {
  pm10ToPm25Ratio: number;
  windSpeedKmh: number;
  relativeHumidityPct: number;
  ruleCode:
    | 'vehicular_exhaust'
    | 'road_dust'
    | 'stagnation_biomass'
    | 'photochemical_smog'
    | 'urban_baseline';
}

export interface CauseAttribution {
  primarySource: string;
  confidenceLabel: string;
  summary: string;
  contributingFactors: string[];
  fingerprint: SourceFingerprintMetrics;
}

export interface ImportantAlert {
  id: string;
  label: string;
  detail: string;
}

export interface ChatContextPayload {
  cityName: string;
  wardLabel: string;
  coordinates: string;
  observedAtIso?: string;
  dataSource: 'live' | 'fallback';
  currentAqi: number;
  severityLabel: string;
  dominantPollutant: string;
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  uvIndex: number;
  windSpeedKmh: number;
  relativeHumidityPct: number;
  pm10ToPm25Ratio: number;
  bestWindowLabel: string;
  bestWindowAqi: number;
  peakWindowLabel: string;
  peakWindowAqi: number;
  exposureReductionPct: number;
  activity: ActivityType;
  sensitivity: SensitivityLevel;
  causePrimarySource: string;
  causeSummary: string;
  doseSummary?: string;
  hourlySummary: Array<{
    hour: string;
    aqi: number;
    pm25: number;
    no2: number;
    o3: number;
  }>;
}
