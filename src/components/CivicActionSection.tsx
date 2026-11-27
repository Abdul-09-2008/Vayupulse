import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, Download, FileWarning } from 'lucide-react';
import { ChatContextPayload, CivicReportFormat } from '../types/airQuality';

interface CivicActionSectionProps {
  contextPayload: ChatContextPayload;
}

const REPORT_FORMATS: Array<{
  value: CivicReportFormat;
  label: string;
  description: string;
}> = [
  {
    value: 'municipal_grievance',
    label: 'Municipal Grievance',
    description: 'Formal ward complaint citing coordinates, source fingerprint, and enforcement asks.',
  },
  {
    value: 'school_advisory',
    label: 'School & Parent Advisory',
    description: 'Ready-to-send notice on recess, sports, masks, and safer pickup hours.',
  },
  {
    value: 'resident_whatsapp',
    label: 'WhatsApp Resident Alert',
    description: 'Concise RWA community alert for walkers, commuters, and elderly residents.',
  },
];

export const CivicActionSection: React.FC<CivicActionSectionProps> = ({ contextPayload }) => {
  const [selectedFormat, setSelectedFormat] = useState<CivicReportFormat>('municipal_grievance');
  const [draftText, setDraftText] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const isSevereTrigger =
    contextPayload.currentAqi > 150 ||
    contextPayload.causePrimarySource.toLowerCase().includes('dust') ||
    contextPayload.causePrimarySource.toLowerCase().includes('stagnation');

  const handleGenerate = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setErrorMsg(null);
    setCopied(false);

    try {
      const response = await fetch('/api/civic-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify({
          format: selectedFormat,
          context: contextPayload,
        }),
      });

      const data = (await response.json()) as { draft?: string; error?: string };
      if (!response.ok || !data.draft) {
        throw new Error(data.error || `Failed to generate civic draft (${response.status})`);
      }

      setDraftText(data.draft);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate civic report right now.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!draftText.trim()) return;
    try {
      await navigator.clipboard.writeText(draftText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Clipboard access blocked by browser. Select and copy the draft text manually.');
    }
  };

  const handleDownloadTxt = () => {
    if (!draftText.trim()) return;
    const blob = new Blob([draftText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vayupulse-${contextPayload.cityName.toLowerCase().replace(/\s+/g, '-')}-${selectedFormat}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeFormatMeta =
    REPORT_FORMATS.find((f) => f.value === selectedFormat) ?? REPORT_FORMATS[0];

  return (
    <section
      id="civic"
      aria-labelledby="civic-heading"
      className="mx-auto max-w-[1280px] px-4 pt-4 pb-12 sm:px-6 lg:px-8"
    >
      <div
        className={`rounded-xl border bg-white p-6 ${
          isSevereTrigger ? 'border-[#FCA5A5]' : 'border-[#E2E5E9]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E5E9] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <FileWarning
                className={`h-4 w-4 ${isSevereTrigger ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'}`}
                aria-hidden="true"
              />
              <h2
                id="civic-heading"
                className="font-display text-xl font-bold tracking-tight text-[#11161C]"
              >
                One-Click Civic &amp; Community Action Generator
              </h2>
            </div>
            <p className="mt-1 text-sm text-[#4B5563]">
              Turn live ward telemetry and pollution source fingerprints into a ready-to-send municipal grievance or WhatsApp parent/resident alert.
            </p>
          </div>

          {isSevereTrigger && (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#991B1B]">
              <AlertTriangle className="h-3.5 w-3.5 text-[#B91C1C]" aria-hidden="true" />
              <span>Civic Action Triggered: {contextPayload.severityLabel}</span>
            </div>
          )}
        </div>

        {/* Pre-filled Live Metadata Summary (Unboxed Typographic Strip) */}
        <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-[#E2E5E9] pb-4 text-xs text-[#4B5563]">
          <span className="font-semibold text-[#11161C]">
            {contextPayload.cityName} ({contextPayload.wardLabel})
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{contextPayload.coordinates}</span>
          <span aria-hidden="true">·</span>
          <span className={contextPayload.currentAqi > 150 ? 'font-mono font-semibold text-[#B91C1C]' : 'font-mono'}>
            US AQI {contextPayload.currentAqi}
          </span>
          <span aria-hidden="true">·</span>
          <span>Driver: {contextPayload.dominantPollutant}</span>
          <span aria-hidden="true">·</span>
          <span>Fingerprint: {contextPayload.causePrimarySource}</span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Format Picker + Generate CTA */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-5">
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#374151]">Select Report Template</div>
              <div
                className="flex flex-col gap-1.5 rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] p-1.5"
                role="group"
                aria-label="Civic report format"
              >
                {REPORT_FORMATS.map((fmt) => {
                  const active = selectedFormat === fmt.value;
                  return (
                    <button
                      key={fmt.value}
                      type="button"
                      onClick={() => setSelectedFormat(fmt.value)}
                      aria-pressed={active}
                      className={`rounded-md px-3 py-2.5 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                        active
                          ? 'bg-[#11161C] text-white'
                          : 'text-[#374151] hover:bg-white hover:text-[#11161C]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs leading-relaxed text-[#4B5563]">
                {activeFormatMeta.description}
              </p>
            </div>

            <button
              type="button"
              data-testid="generate-civic-btn"
              onClick={() => void handleGenerate()}
              disabled={isGenerating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <span>
                {isGenerating
                  ? 'Drafting Advisory...'
                  : 'Generate Civic Report / School Advisory'}
              </span>
            </button>
          </div>

          {/* Generated Draft Output Area */}
          <div className="lg:col-span-7">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="civic-draft-textarea" className="text-xs font-medium text-[#374151]">
                Generated Draft Preview (Editable)
              </label>

              {draftText && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs font-medium text-[#11161C] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Text</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs font-medium text-[#11161C] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Download .txt</span>
                  </button>
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
              >
                {errorMsg}
              </div>
            )}

            <textarea
              id="civic-draft-textarea"
              data-testid="civic-draft-output"
              rows={8}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder={`Click "Generate Civic Report / School Advisory" to draft a ${activeFormatMeta.label.toLowerCase()} pre-filled with ${contextPayload.cityName}'s timestamp, coordinates (${contextPayload.coordinates}), dominant pollutant (${contextPayload.dominantPollutant}), and ${contextPayload.causePrimarySource} fingerprint.`}
              className="w-full rounded-lg border border-[#D1D5DB] bg-[#F8F9FA] p-3.5 text-xs leading-relaxed text-[#11161C] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
