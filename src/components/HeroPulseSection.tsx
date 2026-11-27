import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import {
  BestWindowResult,
  CityAirQualityData,
  DominantPollutantInfo,
  ImportantAlert,
  TimeFormat,
} from '../types/airQuality';
import { getAqiSeverity } from '../utils/aqiLogic';
import { ForecastChart } from './ForecastChart';

interface HeroPulseSectionProps {
  data: CityAirQualityData;
  dominant: DominantPollutantInfo;
  bestWindow: BestWindowResult;
  importantAlerts: ImportantAlert[];
  timeFormat: TimeFormat;
  onChangeTimeFormat: (format: TimeFormat) => void;
  isLoading: boolean;
  onRefresh: () => void;
}

export const HeroPulseSection: React.FC<HeroPulseSectionProps> = ({
  data,
  dominant,
  bestWindow,
  importantAlerts,
  timeFormat,
  onChangeTimeFormat,
  isLoading,
  onRefresh,
}) => {
  const severity = getAqiSeverity(data.current.usAqi);
  const guidelinePct = Math.round(dominant.guidelineRatio * 100);
  const isUnhealthyAqi = data.current.usAqi > 150;
  const isHighPm25 = data.current.pm25 > 35;
  const isHighPm10 = data.current.pm10 > 90;
  const isHighNo2 = data.current.no2 > 40;
  const isHighO3OrUv = data.current.o3 > 100 || data.current.uvIndex >= 8;

  return (
    <section id="pulse" aria-labelledby="pulse-heading" className="mx-auto max-w-[1280px] px-4 pt-8 pb-6 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
            <span>{data.city.wardLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">
              {data.city.latitude.toFixed(2)}°N, {data.city.longitude.toFixed(2)}°E
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {data.source === 'live' ? 'Live Open-Meteo Feed' : 'Cached Station Baseline'}
            </span>
          </div>
          <h1
            id="pulse-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-[#11161C] sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            {data.city.name} Air Quality Pulse
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="inline-flex items-center gap-0.5 rounded-md border border-[#D1D5DB] bg-white p-0.5"
            role="group"
            aria-label="Time format"
          >
            <button
              type="button"
              onClick={() => onChangeTimeFormat('12h')}
              aria-pressed={timeFormat === '12h'}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                timeFormat === '12h'
                  ? 'bg-[#11161C] text-white'
                  : 'text-[#4B5563] hover:text-[#11161C]'
              }`}
            >
              12h
            </button>
            <button
              type="button"
              onClick={() => onChangeTimeFormat('24h')}
              aria-pressed={timeFormat === '24h'}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                timeFormat === '24h'
                  ? 'bg-[#11161C] text-white'
                  : 'text-[#4B5563] hover:text-[#11161C]'
              }`}
            >
              24h
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isLoading ? 'Updating...' : 'Refresh Telemetry'}</span>
          </button>
        </div>
      </div>

      {importantAlerts.length > 0 && (
        <div
          data-testid="critical-alerts-banner"
          role="region"
          aria-label="Important warnings and priority actions"
          className="mb-6 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 sm:p-5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#991B1B]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            <span>Important Warnings &amp; Key Actions</span>
          </div>
          <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {importantAlerts.map((alert) => (
              <li
                key={alert.id}
                className="flex items-start gap-2 text-xs leading-relaxed text-[#7F1D1D]"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B91C1C]" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-[#991B1B]">{alert.label}: </span>
                  <span>{alert.detail}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Hero AQI & Dominant Pollutant Card */}
        <div
          className={`flex flex-col justify-between rounded-xl border bg-white p-6 lg:col-span-5 ${
            isUnhealthyAqi ? 'border-[#FCA5A5]' : 'border-[#E2E5E9]'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#64748B]">Current US AQI</p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span
                    data-testid="hero-aqi-value"
                    className={`font-mono text-5xl font-semibold tracking-tight sm:text-6xl ${
                      isUnhealthyAqi ? 'text-[#B91C1C]' : 'text-[#11161C]'
                    }`}
                  >
                    {Math.round(data.current.usAqi)}
                  </span>
                  <span
                    className="rounded-md border px-2.5 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: severity.surfaceTint,
                      borderColor: severity.borderTint,
                      color: severity.textHex,
                    }}
                  >
                    {severity.label}
                  </span>
                </div>
              </div>
            </div>

            {isUnhealthyAqi ? (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-sm font-medium leading-relaxed text-[#991B1B]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                <span>{severity.summary}</span>
              </div>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
                {severity.summary}
              </p>
            )}
          </div>

          <div className="mt-6 border-t border-[#E2E5E9] pt-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B]">
                Dominant Pollutant Driver
              </span>
              <span
                className={`font-mono text-xs ${
                  dominant.guidelineRatio >= 2 ? 'font-semibold text-[#B91C1C]' : 'text-[#4B5563]'
                }`}
              >
                {guidelinePct}% of WHO guideline
              </span>
            </div>

            <div className="mt-2 flex items-baseline justify-between gap-3">
              <div>
                <span data-testid="dominant-pollutant" className="font-display text-lg font-semibold text-[#11161C]">
                  {dominant.symbol}
                </span>
                <span className="ml-2 text-xs text-[#64748B]">{dominant.name}</span>
              </div>
              <div
                className={`font-mono text-base font-semibold ${
                  dominant.guidelineRatio >= 2 ? 'text-[#B91C1C]' : 'text-[#11161C]'
                }`}
              >
                {dominant.value} <span className="text-xs font-normal text-[#64748B]">{dominant.unit}</span>
              </div>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#4B5563]">
              {dominant.explanation}
            </p>
          </div>
        </div>

        {/* Dark-Themed 24-Hour Pollution Forecast Chart */}
        <div className="lg:col-span-7">
          <ForecastChart hourly24={data.hourly24} bestWindow={bestWindow} timeFormat={timeFormat} />
        </div>
      </div>

      {/* 4-column Live Pollutant Breakdown Strip */}
      <div className="mt-6 grid grid-cols-2 divide-y divide-[#E2E5E9] overflow-hidden rounded-xl border border-[#E2E5E9] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className={`p-4 sm:p-5 ${isHighPm25 ? 'bg-[#FEF2F2]/70' : ''}`}>
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>Fine Particulates (PM₂.₅)</span>
            {isHighPm25 && <span className="font-semibold text-[#B91C1C]">High</span>}
          </div>
          <div className={`mt-1 font-mono text-2xl font-semibold ${isHighPm25 ? 'text-[#B91C1C]' : 'text-[#11161C]'}`}>
            {data.current.pm25.toFixed(1)}{' '}
            <span className="text-xs font-normal text-[#64748B]">µg/m³</span>
          </div>
          <div className="mt-1 text-xs text-[#64748B]">WHO 24h ref: 15 µg/m³</div>
        </div>

        <div className={`p-4 sm:p-5 ${isHighPm10 ? 'bg-[#FEF2F2]/70' : ''}`}>
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>Coarse Dust (PM₁₀)</span>
            {isHighPm10 && <span className="font-semibold text-[#B91C1C]">High</span>}
          </div>
          <div className={`mt-1 font-mono text-2xl font-semibold ${isHighPm10 ? 'text-[#B91C1C]' : 'text-[#11161C]'}`}>
            {data.current.pm10.toFixed(1)}{' '}
            <span className="text-xs font-normal text-[#64748B]">µg/m³</span>
          </div>
          <div className="mt-1 text-xs text-[#64748B]">WHO 24h ref: 45 µg/m³</div>
        </div>

        <div className={`p-4 sm:p-5 ${isHighNo2 ? 'bg-[#FEF2F2]/70' : ''}`}>
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>Nitrogen Dioxide (NO₂)</span>
            {isHighNo2 && <span className="font-semibold text-[#B91C1C]">High</span>}
          </div>
          <div className={`mt-1 font-mono text-2xl font-semibold ${isHighNo2 ? 'text-[#B91C1C]' : 'text-[#11161C]'}`}>
            {data.current.no2.toFixed(1)}{' '}
            <span className="text-xs font-normal text-[#64748B]">µg/m³</span>
          </div>
          <div className="mt-1 text-xs text-[#64748B]">WHO 24h ref: 25 µg/m³</div>
        </div>

        <div className={`p-4 sm:p-5 ${isHighO3OrUv ? 'bg-[#FEF2F2]/70' : ''}`}>
          <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>Ozone (O₃) · UV Index</span>
            {isHighO3OrUv && <span className="font-semibold text-[#B91C1C]">High</span>}
          </div>
          <div className={`mt-1 font-mono text-2xl font-semibold ${isHighO3OrUv ? 'text-[#B91C1C]' : 'text-[#11161C]'}`}>
            {data.current.o3.toFixed(1)}{' '}
            <span className="text-xs font-normal text-[#64748B]">µg/m³</span>
          </div>
          <div className={`mt-1 font-mono text-xs ${data.current.uvIndex >= 8 ? 'font-semibold text-[#B91C1C]' : 'text-[#64748B]'}`}>
            UV Index {data.current.uvIndex.toFixed(1)}
          </div>
        </div>
      </div>
    </section>
  );
};
