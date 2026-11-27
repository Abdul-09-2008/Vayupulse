import React from 'react';
import { AlertTriangle, Gauge, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import {
  ActivityType,
  CommuteMode,
  DoseScenarioInput,
  DoseSimulationResult,
  HourlyAirReading,
  MaskType,
  TimeFormat,
} from '../types/airQuality';
import { formatHour } from '../utils/aqiLogic';

interface DoseSimulatorPanelProps {
  scenario: DoseScenarioInput;
  onChangeScenario: (next: DoseScenarioInput) => void;
  simulation: DoseSimulationResult;
  activity: ActivityType;
  hourly24: HourlyAirReading[];
  currentHour24: number;
  timeFormat: TimeFormat;
}

const MASK_OPTIONS: Array<{ value: MaskType; label: string; sub: string }> = [
  { value: 'none', label: 'No Mask', sub: '0% filter' },
  { value: 'surgical', label: 'Surgical / Cloth', sub: '45% filter' },
  { value: 'n95', label: 'N95 / FFP2', sub: '95% filter' },
];

const COMMUTE_OPTIONS: Array<{ value: CommuteMode; label: string }> = [
  { value: 'two_wheeler', label: 'Open Two-Wheeler' },
  { value: 'ac_car', label: 'Closed AC Car' },
  { value: 'metro_walk', label: 'Metro / Walk' },
];

export const DoseSimulatorPanel: React.FC<DoseSimulatorPanelProps> = ({
  scenario,
  onChangeScenario,
  simulation,
  activity,
  hourly24,
  currentHour24,
  timeFormat,
}) => {
  const isSevereOrHigh =
    simulation.exposureLevelLabel === 'Severe' || simulation.exposureLevelLabel === 'High';
  const isLowBudget = simulation.safeOutdoorMinutesRemaining <= 45;

  const activeHour24 =
    scenario.selectedHour24 === null ? currentHour24 : scenario.selectedHour24;
  const isCurrentHour = activeHour24 === currentHour24;

  // Build ordered 0..23 hour options paired with the city's 24h forecast reading
  const dayHours = Array.from({ length: 24 }, (_, hour24) => {
    const match = hourly24.find((h) => h.hour24 === hour24);
    return {
      hour24,
      label: formatHour(hour24, timeFormat),
      aqi: match ? Math.round(match.usAqi) : null,
      isCurrent: hour24 === currentHour24,
    };
  });

  const lungBarColor =
    simulation.lungLoadPct >= 50
      ? 'bg-[#B91C1C]'
      : simulation.lungLoadPct >= 25
        ? 'bg-[#D97706]'
        : 'bg-[#15803D]';

  return (
    <div
      data-testid="dose-simulator-panel"
      className={`mt-6 rounded-xl border bg-white p-6 ${
        isSevereOrHigh ? 'border-[#FCA5A5]' : 'border-[#E2E5E9]'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#E2E5E9] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold tracking-tight text-[#11161C]">
              Personal Inhaled Dose &amp; &ldquo;What-If&rdquo; Simulator
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#4B5563]">
            Choose any time of day, mask protection, commute mode, and duration to recalculate inhaled PM₂.₅, cigarette equivalence, and safe outdoor budget in real time.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-[#64748B]">
          <span>Breathing rate: {simulation.breathingRateM3Hr.toFixed(1)} m³/hr</span>
          {activity === 'outdoor_run' && scenario.commuteMode !== 'ac_car' && (
            <>
              <span aria-hidden="true">·</span>
              <span>High-exertion pace</span>
            </>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Interactive Controls Column */}
        <div className="space-y-4 lg:col-span-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-[#374151]">Mask Type</span>
              <span className="font-mono text-[#64748B]">
                -{simulation.maskReductionPct}% particle load
              </span>
            </div>
            <div
              className="flex flex-wrap gap-1 rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] p-1 sm:grid sm:grid-cols-3"
              role="group"
              aria-label="Mask type"
            >
              {MASK_OPTIONS.map((opt) => {
                const active = scenario.maskType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeScenario({ ...scenario, maskType: opt.value })}
                    aria-pressed={active}
                    className={`flex-1 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                      active
                        ? 'bg-[#11161C] text-white'
                        : 'text-[#4B5563] hover:bg-white hover:text-[#11161C]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-[#374151]">Commute Mode</span>
              <span className="font-mono text-[#64748B]">
                {simulation.cabinReductionPct > 0
                  ? `-${simulation.cabinReductionPct}% cabin shelter`
                  : 'Direct ambient air'}
              </span>
            </div>
            <div
              className="flex flex-wrap gap-1 rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] p-1 sm:grid sm:grid-cols-3"
              role="group"
              aria-label="Commute mode"
            >
              {COMMUTE_OPTIONS.map((opt) => {
                const active = scenario.commuteMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeScenario({ ...scenario, commuteMode: opt.value })}
                    aria-pressed={active}
                    className={`flex-1 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                      active
                        ? 'bg-[#1D4ED8] text-white'
                        : 'text-[#4B5563] hover:bg-white hover:text-[#11161C]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-[#E2E5E9] pt-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <label htmlFor="departure-hour-select" className="font-medium text-[#374151]">
                  Departure Time
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className="font-mono font-semibold text-[#11161C]"
                    data-testid="shift-readout"
                  >
                    {simulation.targetHourLabel}
                    {isCurrentHour ? ' (Now)' : ''}
                  </span>
                  {!isCurrentHour && (
                    <button
                      type="button"
                      onClick={() => onChangeScenario({ ...scenario, selectedHour24: null })}
                      className="font-medium text-[#1D4ED8] hover:underline underline-offset-2"
                    >
                      Now
                    </button>
                  )}
                </div>
              </div>

              <select
                id="departure-hour-select"
                value={activeHour24}
                onChange={(e) =>
                  onChangeScenario({
                    ...scenario,
                    selectedHour24: Number(e.target.value),
                  })
                }
                className="mb-2 w-full rounded-md border border-[#D1D5DB] bg-[#F9FAFB] px-2.5 py-1.5 font-mono text-xs font-medium text-[#11161C] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              >
                {dayHours.map((slot) => (
                  <option key={slot.hour24} value={slot.hour24}>
                    {slot.label}
                    {slot.isCurrent ? ' (Current)' : ''}
                    {slot.aqi !== null ? ` · AQI ${slot.aqi}` : ''}
                  </option>
                ))}
              </select>

              <input
                id="departure-hour-slider"
                type="range"
                aria-label="Departure time across 24-hour day"
                min={0}
                max={23}
                step={1}
                value={activeHour24}
                onChange={(e) =>
                  onChangeScenario({
                    ...scenario,
                    selectedHour24: Number(e.target.value),
                  })
                }
                className="h-2 w-full cursor-pointer accent-[#1D4ED8]"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-[#64748B]">
                <span>{formatHour(0, timeFormat, true)}</span>
                <span>{formatHour(12, timeFormat, true)}</span>
                <span>{formatHour(23, timeFormat, true)}</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label htmlFor="trip-duration-slider" className="font-medium text-[#374151]">
                  Trip Duration
                </label>
                <span className="font-mono font-semibold text-[#11161C]">
                  {scenario.durationMinutes} min
                </span>
              </div>
              <input
                id="trip-duration-slider"
                type="range"
                min={15}
                max={90}
                step={5}
                value={scenario.durationMinutes}
                onChange={(e) =>
                  onChangeScenario({
                    ...scenario,
                    durationMinutes: Number(e.target.value),
                  })
                }
                className="mt-3 h-2 w-full cursor-pointer accent-[#1D4ED8]"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-[#64748B]">
                <span>15m</span>
                <span>45m</span>
                <span>90m</span>
              </div>
            </div>
          </div>
        </div>

        {/* Live Health & Dose Readouts Column */}
        <div className="flex flex-col justify-between border-t border-[#E2E5E9] pt-5 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <div
            data-testid="dose-summary-callout"
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm leading-relaxed ${
              isSevereOrHigh
                ? 'border-[#FECACA] bg-[#FEF2F2] font-medium text-[#991B1B]'
                : 'border-[#E2E5E9] bg-[#F8F9FA] text-[#11161C]'
            }`}
          >
            {isSevereOrHigh ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            ) : (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
            )}
            <span>{simulation.summaryLine}</span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-y-4 border-t border-b border-[#E2E5E9] py-4 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-[#E2E5E9]">
            <div className="pr-3">
              <div className="text-xs text-[#64748B]">Inhaled PM₂.₅</div>
              <div
                data-testid="dose-inhaled-ug"
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  simulation.inhaledPm25Ug >= 30 ? 'text-[#B91C1C]' : 'text-[#11161C]'
                }`}
              >
                {simulation.inhaledPm25Ug.toFixed(1)}{' '}
                <span className="text-xs font-normal text-[#64748B]">µg</span>
              </div>
            </div>

            <div className="pl-3 sm:px-3">
              <div className="text-xs text-[#64748B]">Cigarette Equiv.</div>
              <div
                data-testid="dose-cigarettes"
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  simulation.cigaretteEquivalent >= 1.2 ? 'text-[#B91C1C]' : 'text-[#11161C]'
                }`}
              >
                {simulation.cigaretteEquivalent.toFixed(1)}{' '}
                <span className="text-xs font-normal text-[#64748B]">cigs</span>
              </div>
            </div>

            <div className="pr-3 sm:px-3">
              <div className="text-xs text-[#64748B]">Daily Exposure Score</div>
              <div
                data-testid="dose-exposure-score"
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  isSevereOrHigh ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
              >
                {simulation.dailyExposureScore}
                <span className="text-xs font-normal text-[#64748B]">/100 · {simulation.exposureLevelLabel}</span>
              </div>
            </div>

            <div className="pl-3">
              <div className="text-xs text-[#64748B]">Safe Outdoor Budget</div>
              <div
                data-testid="dose-outdoor-budget"
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  isLowBudget ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'
                }`}
              >
                {simulation.safeOutdoorMinutesRemaining}{' '}
                <span className="text-xs font-normal text-[#64748B]">min left</span>
              </div>
            </div>
          </div>

          {/* Lung Load Meter */}
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#374151]">
                <Gauge className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
                <span>Lung Load Meter (Share of Daily Safe WHO PM₂.₅ Ceiling)</span>
              </span>
              <span
                data-testid="lung-load-pct"
                className={`font-mono font-semibold tabular-nums ${
                  simulation.lungLoadPct >= 50 ? 'text-[#B91C1C]' : 'text-[#11161C]'
                }`}
              >
                {simulation.lungLoadPct}%
              </span>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]"
              role="progressbar"
              aria-label="Daily lung load percentage"
              aria-valuenow={simulation.lungLoadPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full transition-all duration-200 ${lungBarColor}`}
                style={{ width: `${Math.max(3, simulation.lungLoadPct)}%` }}
              />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
              <span>
                Trip ambient PM₂.₅: {simulation.ambientPm25.toFixed(1)} µg/m³ → Effective inhaled concentration: {simulation.effectivePm25.toFixed(1)} µg/m³
              </span>
              {simulation.shiftToBestSavingsPct >= 10 && (
                <span className="font-mono font-medium text-[#15803D]">
                  Best window cuts dose -{simulation.shiftToBestSavingsPct}%
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
