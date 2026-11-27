import React from 'react';
import { ArrowLeft, Shield } from 'lucide-react';
import { PrivacyPolicyContent } from './PrivacyPolicyContent';

interface PrivacyPolicyPageProps {
  onBackToMonitor: () => void;
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({
  onBackToMonitor,
}) => {
  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#11161C]">
      <header className="sticky top-0 z-30 border-b border-[#E2E5E9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[960px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onBackToMonitor();
            }}
            className="font-display text-lg font-bold tracking-tight text-[#11161C] whitespace-nowrap shrink-0"
          >
            VayuPulse
          </a>
          <button
            type="button"
            onClick={onBackToMonitor}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-medium text-[#11161C] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Air Monitor</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[960px] px-4 py-10 sm:px-6 lg:px-8">
        <article className="rounded-xl border border-[#E2E5E9] bg-white p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-2.5 border-b border-[#E2E5E9] pb-4">
            <Shield className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#11161C]">
                Privacy Policy
              </h1>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Location, environmental telemetry, and AI assistant data practices
              </p>
            </div>
          </div>

          <PrivacyPolicyContent />
        </article>
      </main>
    </div>
  );
};
