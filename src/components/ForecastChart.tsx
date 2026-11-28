import React, { useState } from 'react';
import { BestWindowResult, HourlyAirReading, TimeFormat } from '../types/airQuality';
import { formatHour, getAqiSeverity } from '../utils/aqiLogic';

interface ForecastChartProps {
  hourly24: HourlyAirReading[];
  bestWindow: BestWindowResult;
  timeFormat: TimeFormat;
}

type ChartMetric = 'usAqi' | 'pm25' | 'no2' | 'o3';

const METRIC_CONFIG: Record<
  ChartMetric,
  { label: string; unit: string; threshold: number; thresholdLabel: string; stroke: string }
> = {
  usAqi: {
    label: 'US AQI',
    unit: 'AQI',
    threshold: 100,
    thresholdLabel: 'Moderate Ceiling (100)',
    stroke: '#E2E8F0',
  },
  pm25: {
    label: 'PM₂.₅',
    unit: 'µg/m³',
    threshold: 35,
    thresholdLabel: '24h Caution (35 µg/m³)',
    stroke: '#93C5FD',
  },
  no2: {
    label: 'NO₂',
    unit: 'µg/m³',
    threshold: 40,
    thresholdLabel: 'Corridor Threshold (40 µg/m³)',
    stroke: '#FCD34D',
  },
  o3: {
    label: 'O₃',
    unit: 'µg/m³',
    threshold: 100,
    thresholdLabel: 'WHO 8h Limit (100 µg/m³)',
    stroke: '#6EE7B7',
  },
};

export const ForecastChart: React.FC<ForecastChartProps> = ({ hourly24, bestWindow, timeFormat }) => {
  const [metric, setMetric] = useState<ChartMetric>('usAqi');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const activeIdx = hoveredIdx !== null && hourly24[hoveredIdx] ? hoveredIdx : 0;
  const activePoint = hourly24[activeIdx];
  const cfg = METRIC_CONFIG[metric];

  const width = 760;
  const height = 250;
  const padLeft = 44;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = hourly24.map((h) => h[metric]);
  const dataMin = values.length > 0 ? Math.min(...values) : 0;
  const dataMax = values.length > 0 ? Math.max(...values) : 50;
  const rawSpan = Math.max(12, dataMax - dataMin);

  const yMin = dataMin > 30 ? Math.max(0, Math.floor((dataMin - rawSpan * 0.45) / 10) * 10) : 0;
  const yMax = Math.ceil((dataMax + rawSpan * 0.35) / 10) * 10;

  const xForIdx = (i: number) =>
    padLeft + (hourly24.length > 1 ? (i / (hourly24.length - 1)) * plotW : plotW / 2);
  const yForVal = (val: number) =>
    padTop + plotH - ((Math.max(yMin, val) - yMin) / (yMax - yMin || 1)) * plotH;

  const points = hourly24.map((h, i) => `${xForIdx(i).toFixed(1)},${yForVal(h[metric]).toFixed(1)}`);
  const polylineStr = points.join(' ');
  const areaStr =
    hourly24.length > 0
      ? `${xForIdx(0).toFixed(1)},${(padTop + plotH).toFixed(1)} ${polylineStr} ${xForIdx(
          hourly24.length - 1
        ).toFixed(1)},${(padTop + plotH).toFixed(1)}`
      : '';

  const bestX1 = xForIdx(bestWindow.startIndex);
  const bestX2 = xForIdx(Math.min(hourly24.length - 1, bestWindow.endIndex));
  const bestBandX = Math.max(padLeft, bestX1 - 8);
  const bestBandW = Math.max(24, bestX2 - bestX1 + 16);

  const thresholdY = yForVal(cfg.threshold);
  const showThreshold = cfg.threshold >= yMin && cfg.threshold <= yMax;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) =>
    Math.round(yMin + (yMax - yMin) * ratio)
  );

  const activeSeverity = activePoint ? getAqiSeverity(activePoint.usAqi) : null;

  const handleChartKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (hourly24.length === 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setHoveredIdx((prev) => Math.min(hourly24.length - 1, (prev ?? 0) + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setHoveredIdx((prev) => Math.max(0, (prev ?? 0) - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setHoveredIdx(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setHoveredIdx(hourly24.length - 1);
    }
  };

  return (
    <div className="flex flex-col justify-between rounded-xl border border-[#232A34] bg-[#11161C] p-5 text-[#F1F5F9]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#232A34] pb-3.5">
        <div>
          <h2 className="font-display text-sm font-semibold text-white">
            24-Hour Pollution Forecast
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Shaded green band marks cleanest 2-hour window ({bestWindow.windowLabel})
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#1A212B] p-1" role="group" aria-label="Forecast chart pollutant metric">
          {(Object.keys(METRIC_CONFIG) as ChartMetric[]).map((key) => {
            const active = metric === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                aria-pressed={active}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#93C5FD] ${
                  active
                    ? 'bg-[#2C3542] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {METRIC_CONFIG[key].label}
              </button>
            );
          })}
        </div>
      </div>

      {activePoint && (
        <div
          aria-live="polite"
          className="my-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#171E27] px-3.5 py-2 text-xs"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-mono font-semibold text-white">
              {formatHour(activePoint.hour24, timeFormat)}
            </span>
            <span className="text-[#94A3B8]" aria-hidden="true">·</span>
            <span className="font-mono text-[#E2E8F0]">
              US AQI {activePoint.usAqi}
            </span>
            {activeSeverity && (
              <span className="text-[#94A3B8]">({activeSeverity.shortLabel})</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-[#CBD5E1]">
            <span>PM₂.₅ {activePoint.pm25.toFixed(1)}</span>
            <span>PM₁₀ {activePoint.pm10.toFixed(1)}</span>
            <span>NO₂ {activePoint.no2.toFixed(1)}</span>
            <span>O₃ {activePoint.o3.toFixed(1)}</span>
            <span>UV {activePoint.uvIndex.toFixed(1)}</span>
          </div>
        </div>
      )}

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          tabIndex={0}
          onKeyDown={handleChartKeyDown}
          className="h-56 w-full select-none overflow-visible rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#93C5FD] sm:h-64"
          role="img"
          aria-label={`24-hour ${cfg.label} forecast line chart. Use left and right arrow keys to inspect hourly values.`}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="forecastAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={cfg.stroke} stopOpacity="0.22" />
              <stop offset="100%" stopColor={cfg.stroke} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Best 2-hour window band */}
          <rect
            x={bestBandX}
            y={padTop}
            width={Math.min(bestBandW, padLeft + plotW - bestBandX)}
            height={plotH}
            fill="#15803D"
            fillOpacity="0.22"
            rx="3"
          />

          {/* Horizontal Y gridlines */}
          {yTicks.map((tick) => {
            const y = yForVal(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#232A34"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#94A3B8] font-mono text-[10px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Guideline threshold line */}
          {showThreshold && (
            <g>
              <line
                x1={padLeft}
                y1={thresholdY}
                x2={width - padRight}
                y2={thresholdY}
                stroke="#D97706"
                strokeWidth="1"
                strokeDasharray="4 4"
                strokeOpacity="0.65"
              />
              <text
                x={width - padRight}
                y={thresholdY - 5}
                textAnchor="end"
                className="fill-[#FBBF24] font-mono text-[9.5px]"
              >
                {cfg.thresholdLabel}
              </text>
            </g>
          )}

          {/* Area and main trend line */}
          {areaStr && <polygon points={areaStr} fill="url(#forecastAreaGrad)" />}
          {polylineStr && (
            <polyline
              fill="none"
              stroke={cfg.stroke}
              strokeWidth="2.25"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polylineStr}
            />
          )}

          {/* X-axis labels every 3 hours */}
          {hourly24.map((h, i) => {
            if (i % 3 !== 0 && i !== hourly24.length - 1) return null;
            const x = xForIdx(i);
            return (
              <text
                key={`${h.isoTime}-${i}`}
                x={x}
                y={height - 10}
                textAnchor="middle"
                className="fill-[#94A3B8] font-mono text-[10px]"
              >
                {formatHour(h.hour24, timeFormat, true)}
              </text>
            );
          })}

          {/* Interactive crosshair & active dot */}
          {activePoint && (
            <g>
              <line
                x1={xForIdx(activeIdx)}
                y1={padTop}
                x2={xForIdx(activeIdx)}
                y2={padTop + plotH}
                stroke="#64748B"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={xForIdx(activeIdx)}
                cy={yForVal(activePoint[metric])}
                r="4.5"
                fill="#11161C"
                stroke={cfg.stroke}
                strokeWidth="2.25"
              />
            </g>
          )}

          {/* Invisible hover columns for smooth scrubbing */}
          {hourly24.map((h, i) => {
            const colW = hourly24.length > 1 ? plotW / (hourly24.length - 1) : plotW;
            const x = xForIdx(i) - colW / 2;
            return (
              <rect
                key={`hit-${h.isoTime}-${i}`}
                x={Math.max(padLeft - 6, x)}
                y={padTop}
                width={colW}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(i)}
                onClick={() => setHoveredIdx(i)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};
