import React from 'react';
import { CauseAttribution, CityAirQualityData, TimeFormat } from '../types/airQuality';
import { formatHour, getAqiSeverity } from '../utils/aqiLogic';

interface ComparisonSectionProps {
  currentData: CityAirQualityData;
  compareCityId: string;
  onChangeCompareCityId: (id: string) => void;
  allCitiesData: Record<string, CityAirQualityData>;
  cause: CauseAttribution;
  timeFormat: TimeFormat;
}

export const ComparisonSection: React.FC<ComparisonSectionProps> = ({
  currentData,
  compareCityId,
  onChangeCompareCityId,
  allCitiesData,
  cause,
  timeFormat,
}) => {
  const compareData =
    allCitiesData[compareCityId] ||
    Object.values(allCitiesData).find((c) => c.city.id !== currentData.city.id) ||
    currentData;

  const rows: Array<{
    label: string;
    unit: string;
    currentVal: number;
    compareVal: number;
    decimals: number;
    warnThreshold: number;
  }> = [
    {
      label: 'US AQI',
      unit: 'index',
      currentVal: currentData.current.usAqi,
      compareVal: compareData.current.usAqi,
      decimals: 0,
      warnThreshold: 150,
    },
    {
      label: 'Fine Particulates (PM₂.₅)',
      unit: 'µg/m³',
      currentVal: currentData.current.pm25,
      compareVal: compareData.current.pm25,
      decimals: 1,
      warnThreshold: 55,
    },
    {
      label: 'Coarse Dust (PM₁₀)',
      unit: 'µg/m³',
      currentVal: currentData.current.pm10,
      compareVal: compareData.current.pm10,
      decimals: 1,
      warnThreshold: 150,
    },
    {
      label: 'Nitrogen Dioxide (NO₂)',
      unit: 'µg/m³',
      currentVal: currentData.current.no2,
      compareVal: compareData.current.no2,
      decimals: 1,
      warnThreshold: 40,
    },
    {
      label: 'Ground Ozone (O₃)',
      unit: 'µg/m³',
      currentVal: currentData.current.o3,
      compareVal: compareData.current.o3,
      decimals: 1,
      warnThreshold: 100,
    },
  ];

  const currentSeverity = getAqiSeverity(currentData.current.usAqi);
  const compareSeverity = getAqiSeverity(compareData.current.usAqi);
  const isUnhealthyCurrent = currentData.current.usAqi > 150;

  return (
    <section
      id="compare"
      aria-labelledby="compare-heading"
      className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mb-5">
        <h2
          id="compare-heading"
          className="font-display text-xl font-bold tracking-tight text-[#11161C]"
        >
          Hotspot Comparison & Source Attribution
        </h2>
        <p className="mt-1 text-sm text-[#4B5563]">
          Benchmark {currentData.city.name} against another metro station and inspect likely urban emission drivers.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Side-by-Side City/Zone Compare */}
        <div className="rounded-xl border border-[#E2E5E9] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E5E9] pb-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#11161C]">
                Side-by-Side Station Benchmark
              </h3>
              <p className="text-xs text-[#64748B]">
                {currentData.city.name} ({currentSeverity.shortLabel}) vs.{' '}
                {compareData.city.name} ({compareSeverity.shortLabel})
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="compare-city-select" className="text-xs text-[#64748B]">
                Compare with
              </label>
              <select
                id="compare-city-select"
                value={compareData.city.id}
                onChange={(e) => onChangeCompareCityId(e.target.value)}
                className="rounded-md border border-[#D1D5DB] bg-[#F9FAFB] px-2.5 py-1.5 text-xs font-medium text-[#11161C] focus:border-[#1D4ED8] focus:outline-none"
              >
                {Object.values(allCitiesData).map((entry) => (
                  <option key={entry.city.id} value={entry.city.id}>
                    {entry.city.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-2 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E5E9] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pr-4">Pollutant Metric</th>
                  <th className="px-3 py-2.5 text-right">{currentData.city.name}</th>
                  <th className="px-3 py-2.5 text-right">{compareData.city.name}</th>
                  <th className="py-2.5 pl-3 text-right">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5E9]">
                {rows.map((row) => {
                  const delta = row.currentVal - row.compareVal;
                  const formattedDelta =
                    delta > 0
                      ? `+${delta.toFixed(row.decimals)}`
                      : delta.toFixed(row.decimals);
                  const deltaColor =
                    Math.abs(delta) < 1
                      ? 'text-[#64748B]'
                      : delta > 0
                        ? 'text-[#B91C1C]'
                        : 'text-[#15803D]';

                  return (
                    <tr key={row.label} className="hover:bg-[#F9FAFB]">
                      <td className="py-3 pr-4">
                        <span className="font-medium text-[#11161C]">{row.label}</span>
                        <span className="ml-1.5 font-mono text-[11px] text-[#64748B]">
                          {row.unit}
                        </span>
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-mono font-semibold ${
                          row.currentVal > row.warnThreshold ? 'text-[#B91C1C]' : 'text-[#11161C]'
                        }`}
                      >
                        {row.currentVal.toFixed(row.decimals)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#4B5563]">
                        {row.compareVal.toFixed(row.decimals)}
                      </td>
                      <td className={`py-3 pl-3 text-right font-mono font-medium ${deltaColor}`}>
                        {formattedDelta}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Ratio-Based Source Fingerprinting */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E2E5E9] bg-white p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E5E9] pb-3.5">
              <h3 className="font-display text-sm font-semibold text-[#11161C]">
                Pollution Source Fingerprinting
              </h3>
              <span className="text-xs font-medium text-[#4B5563]">
                {cause.confidenceLabel}
              </span>
            </div>

            <div className="mt-4">
              <div
                data-testid="cause-primary-source"
                className={`font-display text-lg font-semibold ${
                  isUnhealthyCurrent ? 'text-[#991B1B]' : 'text-[#11161C]'
                }`}
              >
                {cause.primarySource}
              </div>
              <p
                className={`mt-2 text-sm leading-relaxed ${
                  isUnhealthyCurrent
                    ? 'rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 font-medium text-[#991B1B]'
                    : 'text-[#4B5563]'
                }`}
              >
                {cause.summary}
              </p>
            </div>

            {/* Ratio & Meteorology Telemetry Strip */}
            <div
              data-testid="fingerprint-metrics-strip"
              className="mt-4 grid grid-cols-3 divide-x divide-[#E2E5E9] border-t border-b border-[#E2E5E9] py-3"
            >
              <div className="pr-3">
                <div className="text-[11px] text-[#64748B]">PM₁₀ / PM₂.₅</div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#11161C]">
                  {cause.fingerprint.pm10ToPm25Ratio.toFixed(2)}×
                </div>
              </div>
              <div className="px-3">
                <div className="text-[11px] text-[#64748B]">Wind Speed</div>
                <div
                  className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                    cause.fingerprint.windSpeedKmh < 5 ? 'text-[#B91C1C]' : 'text-[#11161C]'
                  }`}
                >
                  {cause.fingerprint.windSpeedKmh.toFixed(1)} km/h
                </div>
              </div>
              <div className="pl-3">
                <div className="text-[11px] text-[#64748B]">Humidity</div>
                <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#11161C]">
                  {cause.fingerprint.relativeHumidityPct}%
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="text-xs font-medium text-[#64748B]">
              Observed Ratio Signals ({formatHour(currentData.current.hour24, timeFormat)} local)
            </div>
            <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[#374151]">
              {cause.contributingFactors.map((factor, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#4B5563]" aria-hidden="true" />
                  <span>{factor}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
