import {
  ActivityType,
  AqiSeverityInfo,
  BestWindowResult,
  CauseAttribution,
  CityAirQualityData,
  CityLocation,
  DominantPollutantInfo,
  DoseScenarioInput,
  DoseSimulationResult,
  HourlyAirReading,
  ImportantAlert,
  ProtectionChecklistItem,
  SensitivityLevel,
  TimeFormat,
} from '../types/airQuality';

export const CITY_PRESETS: CityLocation[] = [
  {
    id: 'delhi',
    name: 'Delhi',
    wardLabel: 'ITO · Central NCR',
    state: 'Delhi NCT',
    latitude: 28.6139,
    longitude: 77.209,
    isPreset: true,
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    wardLabel: 'Indiranagar · East Zone',
    state: 'Karnataka',
    latitude: 12.9716,
    longitude: 77.5946,
    isPreset: true,
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    wardLabel: 'Bandra · Western Suburbs',
    state: 'Maharashtra',
    latitude: 19.076,
    longitude: 72.8777,
    isPreset: true,
  },
  {
    id: 'guwahati',
    name: 'Guwahati',
    wardLabel: 'Dispur · Brahmaputra Basin',
    state: 'Assam',
    latitude: 26.1445,
    longitude: 91.7362,
    isPreset: true,
  },
  {
    id: 'chennai',
    name: 'Chennai',
    wardLabel: 'Adyar · Coastal South',
    state: 'Tamil Nadu',
    latitude: 13.0827,
    longitude: 80.2707,
    isPreset: true,
  },
  {
    id: 'kolkata',
    name: 'Kolkata',
    wardLabel: 'Ballygunge · South Central',
    state: 'West Bengal',
    latitude: 22.5726,
    longitude: 88.3639,
    isPreset: true,
  },
  {
    id: 'hyderabad',
    name: 'Hyderabad',
    wardLabel: 'Jubilee Hills · West Corridor',
    state: 'Telangana',
    latitude: 17.385,
    longitude: 78.4867,
    isPreset: true,
  },
];

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  outdoor_run: 'Outdoor Run / Workout',
  two_wheeler: 'Two-Wheeler Commute',
  walking_transit: 'Walking / Transit',
  kids_elderly: 'Kids / Elderly Outdoor',
};

export const SENSITIVITY_LABELS: Record<SensitivityLevel, string> = {
  standard: 'Standard Adult',
  sensitive: 'Sensitive / Asthmatic',
};

export function formatHour(
  hour24: number,
  format: TimeFormat = '24h',
  compact = false
): string {
  const normalized = ((Math.round(hour24) % 24) + 24) % 24;
  if (format === '24h') {
    return `${String(normalized).padStart(2, '0')}:00`;
  }
  const period = normalized >= 12 ? 'PM' : 'AM';
  const hour12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return compact ? `${hour12} ${period}` : `${hour12}:00 ${period}`;
}

export function getAqiSeverity(aqi: number): AqiSeverityInfo {
  const rounded = Math.max(0, Math.round(aqi));
  if (rounded <= 50) {
    return {
      level: 'good',
      label: 'Good',
      shortLabel: 'Good',
      colorHex: '#15803D',
      surfaceTint: '#ECFDF3',
      borderTint: '#BBF7D0',
      textHex: '#166534',
      summary: 'Air quality poses minimal health risk across general and sensitive groups.',
    };
  }
  if (rounded <= 100) {
    return {
      level: 'moderate',
      label: 'Moderate',
      shortLabel: 'Moderate',
      colorHex: '#B45309',
      surfaceTint: '#FFFBEB',
      borderTint: '#FDE68A',
      textHex: '#92400E',
      summary: 'Acceptable ambient air; unusually sensitive individuals should monitor symptoms.',
    };
  }
  if (rounded <= 150) {
    return {
      level: 'sensitive',
      label: 'Unhealthy for Sensitive Groups',
      shortLabel: 'Sensitive Risk',
      colorHex: '#C2410C',
      surfaceTint: '#FFF7ED',
      borderTint: '#FED7AA',
      textHex: '#9A3412',
      summary: 'Children, older adults, and people with respiratory conditions may feel irritation.',
    };
  }
  if (rounded <= 200) {
    return {
      level: 'unhealthy',
      label: 'Unhealthy',
      shortLabel: 'Unhealthy',
      colorHex: '#B91C1C',
      surfaceTint: '#FEF2F2',
      borderTint: '#FECACA',
      textHex: '#991B1B',
      summary: 'Everyone may begin to experience respiratory discomfort during prolonged exertion.',
    };
  }
  if (rounded <= 300) {
    return {
      level: 'very_unhealthy',
      label: 'Very Unhealthy',
      shortLabel: 'Very Unhealthy',
      colorHex: '#B91C1C',
      surfaceTint: '#FEF2F2',
      borderTint: '#FCA5A5',
      textHex: '#991B1B',
      summary: 'Health alert: elevated cardiopulmonary stress risk for all urban residents.',
    };
  }
  return {
    level: 'hazardous',
    label: 'Hazardous',
    shortLabel: 'Hazardous',
    colorHex: '#991B1B',
    surfaceTint: '#FEF2F2',
    borderTint: '#F87171',
    textHex: '#7F1D1D',
    summary: 'Emergency conditions: avoid outdoor exposure and filter indoor air continuously.',
  };
}

export function getDominantPollutant(reading: HourlyAirReading): DominantPollutantInfo {
  // Normalize against WHO 2021 short-term / 24h reference thresholds
  const candidates: Array<{
    key: DominantPollutantInfo['key'];
    symbol: string;
    name: string;
    value: number;
    guidelineValue: number;
    guidelineLabel: string;
    explanation: string;
  }> = [
    {
      key: 'pm25',
      symbol: 'PM₂.₅',
      name: 'Fine Particulate Matter',
      value: reading.pm25,
      guidelineValue: 15,
      guidelineLabel: 'WHO 24h Guideline (15 µg/m³)',
      explanation:
        'Microscopic combustion and secondary aerosols (<2.5 µm) capable of deep alveolar penetration.',
    },
    {
      key: 'pm10',
      symbol: 'PM₁₀',
      name: 'Coarse Particulate Matter',
      value: reading.pm10,
      guidelineValue: 45,
      guidelineLabel: 'WHO 24h Guideline (45 µg/m³)',
      explanation:
        'Resuspended road dust, construction debris, and coarse mineral particles irritating upper airways.',
    },
    {
      key: 'no2',
      symbol: 'NO₂',
      name: 'Nitrogen Dioxide',
      value: reading.no2,
      guidelineValue: 25,
      guidelineLabel: 'WHO 24h Guideline (25 µg/m³)',
      explanation:
        'Reactive traffic-corridor gas emitted primarily by diesel, petrol, and generator combustion.',
    },
    {
      key: 'o3',
      symbol: 'O₃',
      name: 'Ground-Level Ozone',
      value: reading.o3,
      guidelineValue: 100,
      guidelineLabel: 'WHO 8h Guideline (100 µg/m³)',
      explanation:
        'Secondary photochemical oxidant formed when sunlight reacts with vehicle NOx and volatile compounds.',
    },
  ];

  const scored = candidates.map((item) => ({
    ...item,
    guidelineRatio: item.guidelineValue > 0 ? item.value / item.guidelineValue : 0,
  }));

  scored.sort((a, b) => b.guidelineRatio - a.guidelineRatio);
  const top = scored[0];

  return {
    key: top.key,
    symbol: top.symbol,
    name: top.name,
    value: Number(top.value.toFixed(1)),
    unit: 'µg/m³',
    guidelineValue: top.guidelineValue,
    guidelineLabel: top.guidelineLabel,
    guidelineRatio: Number(top.guidelineRatio.toFixed(2)),
    explanation: top.explanation,
  };
}

function getEffectiveBurdenScore(
  reading: HourlyAirReading,
  activity: ActivityType,
  sensitivity: SensitivityLevel
): number {
  const sensitivityMultiplier = sensitivity === 'sensitive' ? 1.25 : 1.0;

  let activityWeight = 1.0;
  let extraPenalty = 0;

  switch (activity) {
    case 'outdoor_run':
      // High ventilation rate amplifies PM2.5 + midday ozone + UV stress
      activityWeight = 1.15;
      extraPenalty = reading.o3 * 0.18 + reading.uvIndex * 2.5;
      break;
    case 'two_wheeler':
      // Tailpipe corridor proximity makes NO2 + PM10 particularly harsh
      activityWeight = 1.05;
      extraPenalty = reading.no2 * 0.35 + reading.pm10 * 0.08;
      break;
    case 'walking_transit':
      activityWeight = 1.0;
      extraPenalty = reading.no2 * 0.2;
      break;
    case 'kids_elderly':
      // Vulnerable groups need low PM2.5 and gentle UV/ozone
      activityWeight = 1.25;
      extraPenalty = reading.pm25 * 0.3 + reading.o3 * 0.12;
      break;
  }

  return (reading.usAqi * activityWeight + extraPenalty) * sensitivityMultiplier;
}

function isPracticalActiveSlot(startHour24: number, activity: ActivityType): boolean {
  switch (activity) {
    case 'outdoor_run':
      // 05:00–20:00 (2h slot starting between 05:00 and 18:00)
      return startHour24 >= 5 && startHour24 <= 18;
    case 'kids_elderly':
      // 06:00–19:00 (2h slot starting between 06:00 and 17:00)
      return startHour24 >= 6 && startHour24 <= 17;
    case 'two_wheeler':
    case 'walking_transit':
      // 06:00–20:00 (2h slot starting between 06:00 and 18:00)
      return startHour24 >= 6 && startHour24 <= 18;
  }
}

export function computeBestWindow(
  hourly24: HourlyAirReading[],
  activity: ActivityType,
  sensitivity: SensitivityLevel,
  timeFormat: TimeFormat = '24h'
): BestWindowResult {
  if (!hourly24 || hourly24.length < 2) {
    const startLabel = formatHour(6, timeFormat);
    const endLabel = formatHour(8, timeFormat);
    const peakStart = formatHour(18, timeFormat);
    const peakEnd = formatHour(20, timeFormat);
    return {
      startIndex: 0,
      endIndex: 0,
      startLabel,
      endLabel,
      windowLabel: `${startLabel} – ${endLabel}`,
      bestAvgAqi: 0,
      bestAvgPm25: 0,
      peakWindowLabel: `${peakStart} – ${peakEnd}`,
      peakAvgAqi: 0,
      exposureReductionPct: 0,
      isAllDayHazardous: false,
      recommendationNote: 'Insufficient hourly data to compute an exposure window.',
    };
  }

  let bestPracticalStart = -1;
  let bestPracticalScore = Number.POSITIVE_INFINITY;
  let bestAnyStart = 0;
  let bestAnyScore = Number.POSITIVE_INFINITY;
  let peakStart = 0;
  let peakScore = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < hourly24.length - 1; i++) {
    const scoreA = getEffectiveBurdenScore(hourly24[i], activity, sensitivity);
    const scoreB = getEffectiveBurdenScore(hourly24[i + 1], activity, sensitivity);
    const pairScore = (scoreA + scoreB) / 2;

    if (pairScore < bestAnyScore) {
      bestAnyScore = pairScore;
      bestAnyStart = i;
    }
    if (isPracticalActiveSlot(hourly24[i].hour24, activity) && pairScore < bestPracticalScore) {
      bestPracticalScore = pairScore;
      bestPracticalStart = i;
    }
    if (pairScore > peakScore) {
      peakScore = pairScore;
      peakStart = i;
    }
  }

  const bestStart = bestPracticalStart >= 0 ? bestPracticalStart : bestAnyStart;
  const bestScore = bestPracticalStart >= 0 ? bestPracticalScore : bestAnyScore;

  const bestPair = [hourly24[bestStart], hourly24[bestStart + 1]];
  const peakPair = [hourly24[peakStart], hourly24[peakStart + 1]];

  const bestAvgAqi = Math.round((bestPair[0].usAqi + bestPair[1].usAqi) / 2);
  const bestAvgPm25 = Number(((bestPair[0].pm25 + bestPair[1].pm25) / 2).toFixed(1));
  const peakAvgAqi = Math.round((peakPair[0].usAqi + peakPair[1].usAqi) / 2);

  const startLabel = formatHour(bestPair[0].hour24, timeFormat);
  const endHourNum = (bestPair[1].hour24 + 1) % 24;
  const endLabel = formatHour(endHourNum, timeFormat);

  const peakStartLabel = formatHour(peakPair[0].hour24, timeFormat);
  const peakEndHourNum = (peakPair[1].hour24 + 1) % 24;
  const peakEndLabel = formatHour(peakEndHourNum, timeFormat);

  const rawReduction =
    peakScore > 0 ? Math.round(((peakScore - bestScore) / peakScore) * 100) : 0;
  const exposureReductionPct = Math.max(0, Math.min(95, rawReduction));

  const threshold = sensitivity === 'sensitive' ? 120 : 165;
  const isAllDayHazardous = bestAvgAqi > threshold;

  let recommendationNote = `Cleanest active-daytime 2-hour slot for ${ACTIVITY_LABELS[activity].toLowerCase()}.`;
  if (isAllDayHazardous) {
    recommendationNote =
      'Even the cleanest daytime window exceeds safe exertion thresholds; prefer indoor alternatives.';
  } else if (exposureReductionPct >= 20) {
    recommendationNote = `Cleanest daytime slot, avoiding the ${peakStartLabel}–${peakEndLabel} spike.`;
  }

  return {
    startIndex: bestStart,
    endIndex: bestStart + 1,
    startLabel,
    endLabel,
    windowLabel: `${startLabel} – ${endLabel}`,
    bestAvgAqi,
    bestAvgPm25,
    peakWindowLabel: `${peakStartLabel} – ${peakEndLabel}`,
    peakAvgAqi,
    exposureReductionPct,
    isAllDayHazardous,
    recommendationNote,
  };
}

export function buildProtectionChecklist(
  current: HourlyAirReading,
  activity: ActivityType,
  sensitivity: SensitivityLevel,
  bestWindow: BestWindowResult
): ProtectionChecklistItem[] {
  const items: ProtectionChecklistItem[] = [];
  const isSensitive = sensitivity === 'sensitive';

  if (current.usAqi > (isSensitive ? 100 : 150) || current.pm25 > (isSensitive ? 35 : 55)) {
    items.push({
      id: 'mask',
      priority: 'critical',
      action: 'Wear a fitted N95 / FFP2 respirator outdoors',
      rationale: `Current PM₂.₅ (${current.pm25.toFixed(1)} µg/m³) bypasses cloth and surgical masks.`,
    });
  } else if (activity === 'two_wheeler' && current.usAqi > 75) {
    items.push({
      id: 'mask-commute',
      priority: 'recommended',
      action: 'Use an N95 mask under helmet with visor closed',
      rationale: `Roadside NO₂ (${current.no2.toFixed(1)} µg/m³) and exhaust particulates concentrate in traffic lanes.`,
    });
  } else {
    items.push({
      id: 'mask-optional',
      priority: 'routine',
      action: 'Respirator optional for general outdoor movement',
      rationale: `Current AQI (${Math.round(current.usAqi)}) sits within manageable ambient bounds.`,
    });
  }

  if (
    (activity === 'outdoor_run' || activity === 'kids_elderly') &&
    current.usAqi > (isSensitive ? 120 : 165)
  ) {
    items.push({
      id: 'indoor-switch',
      priority: 'critical',
      action:
        activity === 'outdoor_run'
          ? 'Switch high-intensity workout indoors today'
          : 'Keep children and elderly indoors during peak hours',
      rationale: `Elevated inhalation rates during exertion increase particulate deposition at AQI ${Math.round(current.usAqi)}.`,
    });
  } else {
    items.push({
      id: 'schedule-window',
      priority: 'recommended',
      action: `Schedule outdoor session during ${bestWindow.windowLabel}`,
      rationale: `Forecasts show ~${bestWindow.exposureReductionPct}% lower exposure (avg AQI ${bestWindow.bestAvgAqi}) than peak hours.`,
    });
  }

  if (current.usAqi > 130) {
    items.push({
      id: 'ventilation',
      priority: 'recommended',
      action: `Keep street-facing windows closed until ${bestWindow.startLabel}`,
      rationale: `Avoid drawing ${bestWindow.peakWindowLabel} plume indoors; ventilate only during cleaner trough hours.`,
    });
  } else {
    items.push({
      id: 'ventilation-open',
      priority: 'routine',
      action: 'Cross-ventilate living spaces during low-traffic hours',
      rationale: 'Moderate ambient air helps flush indoor CO₂ and cooking aerosols.',
    });
  }

  if (current.uvIndex >= 6 || current.o3 >= 95) {
    items.push({
      id: 'ozone-uv',
      priority: 'recommended',
      action: 'Avoid midday sun and ground-level ozone buildup',
      rationale: `UV index (${current.uvIndex.toFixed(1)}) accelerates ozone formation (O₃ at ${current.o3.toFixed(1)} µg/m³).`,
    });
  } else if (isSensitive) {
    items.push({
      id: 'reliever',
      priority: 'recommended',
      action: 'Carry rescue inhaler and monitor airway tightness',
      rationale: 'Sensitive profile active: pre-emptively pace exertion if AQI rises above 100.',
    });
  } else if (activity === 'two_wheeler') {
    items.push({
      id: 'route-choice',
      priority: 'routine',
      action: 'Prefer secondary tree-lined streets over arterial flyovers',
      rationale: 'Distance from heavy diesel corridors cuts direct tailpipe NO₂ intake substantially.',
    });
  }

  return items;
}

export function buildImportantAlerts(
  current: HourlyAirReading,
  dominant: DominantPollutantInfo,
  bestWindow: BestWindowResult,
  checklist: ProtectionChecklistItem[],
  sensitivity: SensitivityLevel
): ImportantAlert[] {
  const alerts: ImportantAlert[] = [];
  const severity = getAqiSeverity(current.usAqi);
  const aqiWarnThreshold = sensitivity === 'sensitive' ? 100 : 150;

  if (current.usAqi > aqiWarnThreshold) {
    alerts.push({
      id: 'aqi-alert',
      label: `${severity.label} Air (US AQI ${Math.round(current.usAqi)})`,
      detail: severity.summary,
    });
  }

  if (bestWindow.isAllDayHazardous) {
    alerts.push({
      id: 'all-day-warning',
      label: `Caution All Day (cleanest window avg AQI ${bestWindow.bestAvgAqi})`,
      detail: `Peak spike reaches AQI ${bestWindow.peakAvgAqi} around ${bestWindow.peakWindowLabel}; prefer indoor routines.`,
    });
  }

  for (const item of checklist) {
    if (item.priority === 'critical') {
      alerts.push({
        id: `critical-${item.id}`,
        label: item.action,
        detail: item.rationale,
      });
    }
  }

  if (alerts.length === 0 && dominant.guidelineRatio >= 2.5) {
    alerts.push({
      id: 'pollutant-exceedance',
      label: `Elevated ${dominant.symbol} (${dominant.value} ${dominant.unit})`,
      detail: `${Math.round(dominant.guidelineRatio * 100)}% of WHO 24h reference threshold.`,
    });
  }

  if (alerts.length === 0 && current.uvIndex >= 8) {
    alerts.push({
      id: 'uv-warning',
      label: `Very High UV Index (${current.uvIndex.toFixed(1)})`,
      detail: 'Avoid prolonged midday sun; strong UV accelerates ground-level ozone formation.',
    });
  }

  return alerts;
}

export function explainPollutionCause(reading: HourlyAirReading): CauseAttribution {
  const {
    pm25,
    pm10,
    no2,
    o3,
    uvIndex,
    hour24,
    windSpeedKmh = 7.5,
    relativeHumidityPct = 55,
  } = reading;
  const isRushHour = (hour24 >= 7 && hour24 <= 10) || (hour24 >= 17 && hour24 <= 21);
  const isMidday = hour24 >= 11 && hour24 <= 16;
  const isNightMorning = hour24 >= 22 || hour24 <= 6;

  const pmRatio = pm10 > 0 ? pm25 / pm10 : 0.5;
  const pm10ToPm25Ratio = pm25 > 0 ? Number((pm10 / pm25).toFixed(2)) : 2.0;
  const baseFingerprint = {
    pm10ToPm25Ratio,
    windSpeedKmh: Number(windSpeedKmh.toFixed(1)),
    relativeHumidityPct: Math.round(relativeHumidityPct),
  };
  const factors: string[] = [];

  if (no2 >= 35 && isRushHour) {
    factors.push(`Elevated NO₂ (${no2.toFixed(1)} µg/m³) aligns with urban peak traffic corridors.`);
    factors.push(`Surface wind at ${windSpeedKmh.toFixed(1)} km/h and humidity ${Math.round(relativeHumidityPct)}% frame roadside dispersion.`);
    if (pm25 >= 40) {
      factors.push(`Fine combustion soot (PM₂.₅ ${pm25.toFixed(1)} µg/m³) indicates dense mixed-fleet emissions.`);
    }
    return {
      primarySource: 'Vehicular Traffic Exhaust',
      confidenceLabel: 'High Signal Match',
      summary:
        'Simultaneous spikes in nitrogen dioxide and fine particulates during commute hours point directly to tailpipe emissions and congested roadway idling.',
      contributingFactors: factors,
      fingerprint: {
        ...baseFingerprint,
        ruleCode: 'vehicular_exhaust',
      },
    };
  }

  if (
    (pm10 >= 80 && pm10ToPm25Ratio >= 2.1 && relativeHumidityPct < 55) ||
    (pm10 >= 90 && pmRatio < 0.48)
  ) {
    factors.push(`Coarse PM₁₀/PM₂.₅ ratio of ${pm10ToPm25Ratio.toFixed(2)}× (PM₁₀ ${pm10.toFixed(1)} vs PM₂.₅ ${pm25.toFixed(1)} µg/m³).`);
    factors.push(`Dry ambient humidity (${Math.round(relativeHumidityPct)}%) with ${windSpeedKmh.toFixed(1)} km/h wind favors resuspended mineral dust.`);
    return {
      primarySource: 'Road Dust & Construction Resuspension',
      confidenceLabel: 'High Signal Match',
      summary:
        'A high PM₁₀/PM₂.₅ ratio paired with drier air indicates resuspended road dust, unpaved shoulder grit, and active construction debris.',
      contributingFactors: factors,
      fingerprint: {
        ...baseFingerprint,
        ruleCode: 'road_dust',
      },
    };
  }

  if (pm25 >= 55 && (windSpeedKmh < 5 || (pmRatio >= 0.58 && isNightMorning))) {
    factors.push(`Stagnant wind (${windSpeedKmh.toFixed(1)} km/h) traps fine PM₂.₅ (${pm25.toFixed(1)} µg/m³) near ground level.`);
    factors.push(`Fine-fraction dominance (PM₁₀/PM₂.₅ = ${pm10ToPm25Ratio.toFixed(2)}×) reflects smoke from biomass, waste burning, and regional combustion.`);
    return {
      primarySource: 'Trapped Stagnation / Biomass & Waste Burning',
      confidenceLabel: 'High Signal Match',
      summary:
        'Calm, stagnant air (<5 km/h wind) or shallow boundary-layer trapping prevents smoke from dispersing, concentrating fine combustion particulates at breathing height.',
      contributingFactors: factors,
      fingerprint: {
        ...baseFingerprint,
        ruleCode: 'stagnation_biomass',
      },
    };
  }

  if (o3 >= 90 && (isMidday || uvIndex >= 5)) {
    factors.push(`Afternoon ozone peak at ${o3.toFixed(1)} µg/m³ driven by solar UV (${uvIndex.toFixed(1)}).`);
    factors.push('Morning nitrogen oxides react under sunlight to form secondary ozone plumes downwind.');
    return {
      primarySource: 'Photochemical Smog & Midday Ozone',
      confidenceLabel: 'Moderate-High Match',
      summary:
        'Strong afternoon sunlight is converting earlier traffic emissions into ground-level ozone, making midday exertion harsher on airways.',
      contributingFactors: factors,
      fingerprint: {
        ...baseFingerprint,
        ruleCode: 'photochemical_smog',
      },
    };
  }

  if (no2 >= 25) {
    factors.push(`Steady background NO₂ (${no2.toFixed(1)} µg/m³) from continuous urban mobility.`);
  }
  if (pm25 >= 25) {
    factors.push(`Ambient PM₂.₅ (${pm25.toFixed(1)} µg/m³) with ${windSpeedKmh.toFixed(1)} km/h wind and ${Math.round(relativeHumidityPct)}% humidity.`);
  }
  if (factors.length === 0) {
    factors.push(`Active airflow (${windSpeedKmh.toFixed(1)} km/h) and lower emission density keep concentrations suppressed.`);
  }

  return {
    primarySource:
      reading.usAqi <= 60 ? 'Well-Dispersed Urban Baseline' : 'Mixed Urban Traffic & Background Aerosol',
    confidenceLabel: 'Baseline Profile',
    summary:
      reading.usAqi <= 60
        ? 'Active atmospheric mixing or coastal/regional airflow is dispersing street-level emissions effectively.'
        : 'Moderate levels reflect a blend of everyday road traffic, urban background haze, and local dust resuspension.',
    contributingFactors: factors,
    fingerprint: {
      ...baseFingerprint,
      ruleCode: 'urban_baseline',
    },
  };
}

export function simulatePersonalDose(
  hourly24: HourlyAirReading[],
  bestWindow: BestWindowResult,
  input: DoseScenarioInput,
  activity: ActivityType,
  timeFormat: TimeFormat = '24h'
): DoseSimulationResult {
  const fallbackReading: HourlyAirReading = {
    isoTime: new Date().toISOString(),
    hourLabel: '09:00',
    hour24: 9,
    usAqi: 100,
    pm25: 35,
    pm10: 70,
    no2: 25,
    o3: 50,
    uvIndex: 3,
    windSpeedKmh: 7.5,
    relativeHumidityPct: 55,
  };

  const baseReading = hourly24[0] ?? fallbackReading;
  const targetHour24 =
    input.selectedHour24 === null || Number.isNaN(input.selectedHour24)
      ? baseReading.hour24
      : ((Math.round(input.selectedHour24) % 24) + 24) % 24;
  const targetReading =
    hourly24.find((h) => h.hour24 === targetHour24) ?? baseReading;

  // Breathing rates (m³/hr): resting/indoor 0.5, walking/two-wheeler 1.2, running/cycling 2.8
  let breathingRateM3Hr = 1.2;
  let cabinReductionFactor = 0;

  if (input.commuteMode === 'ac_car') {
    breathingRateM3Hr = 0.5;
    cabinReductionFactor = 0.55;
  } else if (input.commuteMode === 'metro_walk') {
    breathingRateM3Hr = activity === 'outdoor_run' ? 2.8 : 1.2;
    cabinReductionFactor = activity === 'outdoor_run' ? 0 : 0.35;
  } else {
    // two_wheeler
    breathingRateM3Hr = activity === 'outdoor_run' ? 2.8 : 1.2;
    cabinReductionFactor = 0;
  }

  const maskReductionFactor =
    input.maskType === 'n95' ? 0.95 : input.maskType === 'surgical' ? 0.45 : 0;

  const durationMinutes = Math.max(10, Math.min(180, input.durationMinutes));
  const durationHours = durationMinutes / 60;

  const ambientPm25 = targetReading.pm25;
  const effectivePm25 = Number(
    (ambientPm25 * (1 - cabinReductionFactor) * (1 - maskReductionFactor)).toFixed(1)
  );
  const inhaledPm25Ug = Number(
    (effectivePm25 * breathingRateM3Hr * durationHours).toFixed(1)
  );
  // Berkeley Earth equivalence (~22 µg benchmark per cigarette-equivalent acute dose)
  const cigaretteEquivalent = Number((inhaledPm25Ug / 22).toFixed(2));

  // Daily safe WHO PM2.5 budget: 15 µg/m³ × 14 m³/day ≈ 210 µg/day (105 µg/day sensitive)
  const dailySafeBudgetUg = input.sensitivity === 'sensitive' ? 105 : 210;
  const lungLoadPct = Math.min(
    100,
    Math.round((inhaledPm25Ug / dailySafeBudgetUg) * 100)
  );

  const remainingUg = Math.max(0, dailySafeBudgetUg - inhaledPm25Ug);
  const ugPerMinute = Math.max(0.05, (effectivePm25 * breathingRateM3Hr) / 60);
  const safeOutdoorMinutesRemaining = Math.min(
    480,
    Math.round(remainingUg / ugPerMinute)
  );

  const dailyExposureScore = Math.min(
    100,
    Math.max(
      1,
      Math.round(
        (inhaledPm25Ug / (dailySafeBudgetUg * 0.55)) * 65 +
          (targetReading.usAqi / 300) * 35
      )
    )
  );

  const exposureLevelLabel: DoseSimulationResult['exposureLevelLabel'] =
    dailyExposureScore >= 75
      ? 'Severe'
      : dailyExposureScore >= 50
        ? 'High'
        : dailyExposureScore >= 25
          ? 'Moderate'
          : 'Low';

  const bestWindowEffectivePm25 =
    bestWindow.bestAvgPm25 * (1 - cabinReductionFactor) * (1 - maskReductionFactor);
  const bestWindowDoseUg = Number(
    (bestWindowEffectivePm25 * breathingRateM3Hr * durationHours).toFixed(1)
  );
  const shiftToBestSavingsPct =
    inhaledPm25Ug > 0
      ? Math.max(0, Math.round(((inhaledPm25Ug - bestWindowDoseUg) / inhaledPm25Ug) * 100))
      : 0;

  const targetHourLabel = formatHour(targetReading.hour24, timeFormat);
  const modeLabel =
    input.commuteMode === 'ac_car'
      ? 'closed AC car ride'
      : input.commuteMode === 'metro_walk'
        ? activity === 'outdoor_run'
          ? 'outdoor run'
          : 'metro & walk commute'
        : 'two-wheeler commute';

  const summaryLine =
    shiftToBestSavingsPct >= 10
      ? `Your ${durationMinutes}-minute ${modeLabel} at ${targetHourLabel} equals inhaling ~${inhaledPm25Ug.toFixed(1)} µg of PM₂.₅ (roughly ${cigaretteEquivalent.toFixed(1)} cigarettes)—shifting to ${bestWindow.windowLabel} cuts it by ${shiftToBestSavingsPct}%.`
      : `Your ${durationMinutes}-minute ${modeLabel} at ${targetHourLabel} equals inhaling ~${inhaledPm25Ug.toFixed(1)} µg of PM₂.₅ (roughly ${cigaretteEquivalent.toFixed(1)} cigarettes).`;

  return {
    targetHourLabel,
    targetAqi: Math.round(targetReading.usAqi),
    ambientPm25: Number(ambientPm25.toFixed(1)),
    effectivePm25,
    breathingRateM3Hr,
    maskReductionPct: Math.round(maskReductionFactor * 100),
    cabinReductionPct: Math.round(cabinReductionFactor * 100),
    inhaledPm25Ug,
    cigaretteEquivalent,
    lungLoadPct,
    dailyExposureScore,
    exposureLevelLabel,
    safeOutdoorMinutesRemaining,
    bestWindowDoseUg,
    shiftToBestSavingsPct,
    summaryLine,
  };
}

export function findCleanestCityId(
  citiesData: Record<string, CityAirQualityData>,
  excludeCityId?: string
): string {
  const entries = Object.values(citiesData).filter((d) => d.city.id !== excludeCityId);
  if (entries.length === 0) return 'chennai';
  entries.sort((a, b) => a.current.usAqi - b.current.usAqi);
  return entries[0].city.id;
}

export function parseCoordinatesQuery(input: string): { latitude: number; longitude: number } | null {
  const trimmed = input.trim();
  const match = trimmed.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { latitude: Number(lat.toFixed(4)), longitude: Number(lon.toFixed(4)) };
}
