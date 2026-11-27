import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface MethodologyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MethodologyModal: React.FC<MethodologyModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#11161C]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[#E2E5E9] bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E5E9] px-6 py-4">
          <h2
            id="methodology-modal-title"
            className="font-display text-base font-bold text-[#11161C]"
          >
            Telemetry &amp; Advisory Methodology
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close methodology"
            className="rounded-md p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#11161C] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-xs leading-relaxed text-[#374151]">
          <div>
            <h3 className="font-semibold text-[#11161C]">
              01. Live Atmospheric Feeds &amp; US AQI Scale
            </h3>
            <p className="mt-1 text-[#4B5563]">
              Hourly concentrations for US AQI, PM₂.₅, PM₁₀, NO₂, ground-level O₃, and UV Index are retrieved from the Open-Meteo Air Quality model aligned to each city&apos;s local timezone, backed by an offline baseline if external requests time out. Values use the <strong className="font-medium text-[#11161C]">US AQI</strong> scale over a regional grid, which can differ from hyper-local CPCB/DPCC roadside sensors or India&apos;s NAQI scale.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#11161C]">
              02. Exposure Window Scoring
            </h3>
            <p className="mt-1 text-[#4B5563]">
              The Best Window calculator evaluates consecutive 2-hour daytime and early-evening slots (excluding late-night hours after 8 PM / 20:00), weighting fine particulates, traffic-corridor NO₂, and midday ozone/UV according to your selected activity and respiratory sensitivity.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#11161C]">
              03. Pollution Source Fingerprinting
            </h3>
            <p className="mt-1 text-[#4B5563]">
              The rule engine combines PM₁₀/PM₂.₅ ratios, surface wind speed, relative humidity, rush-hour NO₂ spikes, and solar UV ozone formation to separate vehicular traffic exhaust, dry road dust, stagnant biomass/waste smoke (&lt;5 km/h wind), and photochemical smog.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#11161C]">
              04. Personal Inhaled Dose &amp; Exposure Budget
            </h3>
            <p className="mt-1 text-[#4B5563]">
              Inhaled PM₂.₅ (µg) multiplies forecasted concentration by mode breathing rate (0.5 m³/hr resting/AC car, 1.2 m³/hr walking/two-wheeler, 2.8 m³/hr running), cabin shelter, and mask efficiency (45% surgical/cloth, 95% fitted N95), normalized to ~22 µg per cigarette-equivalent and a 210 µg daily WHO safe ceiling (105 µg for sensitive profiles).
            </p>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#E2E5E9] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[#11161C] px-4 py-2 text-xs font-medium text-white hover:bg-[#232A34] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
