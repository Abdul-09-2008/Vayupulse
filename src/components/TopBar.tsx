import React from 'react';
import { MessageSquareText } from 'lucide-react';

interface TopBarProps {
  onOpenAssistant: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenAssistant }) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E5E9] bg-white/95 backdrop-blur-sm">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2.5 focus:z-50 focus:rounded-md focus:bg-[#11161C] focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-[#1D4ED8]"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        <a
          href="#pulse"
          className="font-display text-lg font-bold tracking-tight text-[#11161C] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
        >
          VayuPulse
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B5563]"
        >
          <a
            href="#pulse"
            className="hover:text-[#11161C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Pulse
          </a>
          <a
            href="#advisor"
            className="hover:text-[#11161C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Advisor
          </a>
          <a
            href="#compare"
            className="hover:text-[#11161C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Compare
          </a>
          <a
            href="#civic"
            className="hover:text-[#11161C] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Civic
          </a>
        </nav>

        <button
          type="button"
          onClick={onOpenAssistant}
          className="inline-flex items-center gap-2 rounded-lg bg-[#11161C] px-4 py-2 text-xs font-medium text-white hover:bg-[#232A34] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Ask Air Assistant</span>
        </button>
      </div>
    </header>
  );
};
