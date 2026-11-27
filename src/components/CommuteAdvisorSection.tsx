import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import {
  ActivityType,
  BestWindowResult,
  DoseScenarioInput,
  DoseSimulationResult,
  HourlyAirReading,
  ProtectionChecklistItem,
  SensitivityLevel,
  TimeFormat,
} from '../types/airQuality';
import { ACTIVITY_LABELS, SENSITIVITY_LABELS } from '../utils/aqiLogic';
import { DoseSimulatorPanel } from './DoseSimulatorPanel';

interface CommuteAdvisorSectionProps {
  activity: ActivityType;
  sensitivity: SensitivityLevel;
  onChangeActivity: (activity: ActivityType) => void;
  onChangeSensitivity: (sensitivity: SensitivityLevel) => void;
  bestWindow: BestWindowResult;
  checklist: ProtectionChecklistItem[];
  scenario: DoseScenarioInput;
  onChangeScenario: (next: DoseScenarioInput) => void;
  simulation: DoseSimulationResult;
  hourly24: HourlyAirReading[];
  currentHour24: number;
  timeFormat: TimeFormat;
}

export const CommuteAdvisorSection: React.FC<CommuteAdvisorSectionProps> = ({
  activity,
  sensitivity,
  onChangeActivity,
  onChangeSensitivity,
  bestWindow,
  checklist,
  scenario,
  onChangeScenario,
  simulation,
  hourly24,
  currentHour24,
  timeFormat,
}) => {
  return (
    <section
      id="advisor"
      aria-labelledby="advisor-heading"
      className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mb-5 space-y-4">
        <div>
          <h2
            id="advisor-heading"
            className="font-display text-xl font-bold tracking-tight text-[#11161C]"
          >
            Smart Commute & Routine Advisor
          </h2>
          <p className="mt-1 text-sm text-[#4B5563]">
            Select your activity and respiratory profile to scan the next 24 hours for the lowest-exposure slot.
          </p>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div
            className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E5E9] bg-white p-1"
            role="group"
            aria-label="Activity type"
          >
            {(Object.keys(ACTIVITY_LABELS) as ActivityType[]).map((key) => {
              const active = activity === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChangeActivity(key)}
                  aria-pressed={active}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    active
                      ? 'bg-[#11161C] text-white'
                      : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#11161C]'
                  }`}
                >
                  {ACTIVITY_LABELS[key]}
                </button>
              );
            })}
          </div>

          <div
            className="inline-flex items-center gap-1 self-start rounded-lg border border-[#E2E5E9] bg-white p-1 md:self-auto"
            role="group"
            aria-label="Sensitivity level"
          >
            {(Object.keys(SENSITIVITY_LABELS) as SensitivityLevel[]).map((key) => {
              const active = sensitivity === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChangeSensitivity(key)}
                  aria-pressed={active}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    active
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#11161C]'
                  }`}
                >
                  {SENSITIVITY_LABELS[key]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Best Window Today Calculator Card */}
        <div
          className={`flex flex-col justify-between rounded-xl border bg-white p-6 lg:col-span-5 ${
            bestWindow.isAllDayHazardous ? 'border-[#FCA5A5]' : 'border-[#E2E5E9]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                <Clock className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>Best Window Today</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  bestWindow.isAllDayHazardous ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
              >
                {bestWindow.isAllDayHazardous && (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{bestWindow.isAllDayHazardous ? 'Caution All Day' : 'Optimal 2-Hour Slot'}</span>
              </span>
            </div>

            <div className="mt-3">
              <div
                data-testid="best-window-time"
                className="font-mono text-3xl font-semibold tracking-tight text-[#11161C] sm:text-4xl"
              >
                {bestWindow.windowLabel}
              </div>
              {bestWindow.isAllDayHazardous ? (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-sm font-medium leading-relaxed text-[#991B1B]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
                  <span>{bestWindow.recommendationNote}</span>
                </div>
              ) : (
                <p className="mt-2 text-sm text-[#4B5563]">
                  {bestWindow.recommendationNote}
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 divide-x divide-[#E2E5E9] border-t border-[#E2E5E9] pt-5">
            <div className="pr-3">
              <div className="text-xs text-[#64748B]">Window Avg AQI</div>
              <div
                className={`mt-1 font-mono text-xl font-semibold ${
                  bestWindow.bestAvgAqi > 150 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
              >
                {bestWindow.bestAvgAqi}
              </div>
            </div>
            <div className="px-3">
              <div className="text-xs text-[#64748B]">Peak Window ({bestWindow.peakWindowLabel.split('–')[0].trim()})</div>
              <div
                className={`mt-1 font-mono text-xl font-semibold ${
                  bestWindow.peakAvgAqi > 150 ? 'text-[#B91C1C]' : 'text-[#11161C]'
                }`}
              >
                {bestWindow.peakAvgAqi}
              </div>
            </div>
            <div className="pl-3">
              <div className="text-xs text-[#64748B]">Exposure Cut</div>
              <div
                data-testid="exposure-reduction"
                className="mt-1 font-mono text-xl font-semibold text-[#1D4ED8]"
              >
                -{bestWindow.exposureReductionPct}%
              </div>
            </div>
          </div>
        </div>

        {/* Actionable Protection Checklist */}
        <div className="rounded-xl border border-[#E2E5E9] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-[#E2E5E9] pb-3.5">
            <h3 className="font-display text-sm font-semibold text-[#11161C]">
              Actionable Protection Checklist
            </h3>
            <span className="text-xs text-[#64748B]">
              {ACTIVITY_LABELS[activity]} · {SENSITIVITY_LABELS[sensitivity]}
            </span>
          </div>

          <ul className="mt-3 space-y-2.5" data-testid="protection-checklist">
            {checklist.map((item) => {
              const isCritical = item.priority === 'critical';
              const isRecommended = item.priority === 'recommended';
              return (
                <li
                  key={item.id}
                  className={
                    isCritical
                      ? 'flex items-start gap-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-3'
                      : 'flex items-start gap-3 border-b border-[#E2E5E9] py-3 last:border-b-0 last:pb-0'
                  }
                >
                  <div className="mt-0.5 shrink-0">
                    {isCritical ? (
                      <AlertTriangle className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
                    ) : isRecommended ? (
                      <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          isCritical ? 'text-[#991B1B]' : 'text-[#11161C]'
                        }`}
                      >
                        {item.action}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          isCritical
                            ? 'text-[#B91C1C]'
                            : isRecommended
                              ? 'text-[#1D4ED8]'
                              : 'text-[#15803D]'
                        }`}
                      >
                        {item.priority === 'critical'
                          ? 'Priority Warning'
                          : item.priority === 'recommended'
                            ? 'Advised'
                            : 'Routine'}
                      </span>
                    </div>
                    <p
                      className={`mt-0.5 text-xs leading-relaxed ${
                        isCritical ? 'text-[#7F1D1D]' : 'text-[#4B5563]'
                      }`}
                    >
                      {item.rationale}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <DoseSimulatorPanel
        scenario={scenario}
        onChangeScenario={onChangeScenario}
        simulation={simulation}
        activity={activity}
        hourly24={hourly24}
        currentHour24={currentHour24}
        timeFormat={timeFormat}
      />
    </section>
  );
};
