import React, { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { PrivacyPolicyContent } from './PrivacyPolicyContent';

interface PrivacyNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenStandalonePage: () => void;
}

export const PrivacyNoticeModal: React.FC<PrivacyNoticeModalProps> = ({
  isOpen,
  onClose,
  onOpenStandalonePage,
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
      aria-labelledby="privacy-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-[#E2E5E9] bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E5E9] px-6 py-4 shrink-0">
          <h2
            id="privacy-modal-title"
            className="font-display text-base font-bold text-[#11161C]"
          >
            VayuPulse Privacy Policy
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="rounded-md p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#11161C] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain px-6 py-5">
          <PrivacyPolicyContent />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E5E9] px-6 py-3.5 shrink-0">
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onOpenStandalonePage();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline underline-offset-2"
          >
            <span>Open standalone page (/privacy)</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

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
