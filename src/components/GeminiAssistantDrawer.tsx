import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, Send, X } from 'lucide-react';
import { ChatContextPayload } from '../types/airQuality';
import { ACTIVITY_LABELS, SENSITIVITY_LABELS } from '../utils/aqiLogic';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface GeminiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  contextPayload: ChatContextPayload;
}

const QUICK_PROMPTS = [
  "Explain today's spike in plain English",
  'Is a 6 PM outdoor run safe here?',
  'Draft a ward pollution alert',
];

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#11161C]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFormattedAssistantText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#4B5563]" aria-hidden="true" />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export const GeminiAssistantDrawer: React.FC<GeminiAssistantDrawerProps> = ({
  isOpen,
  onClose,
  contextPayload,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, isSending]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setErrorMsg(null);
    setIsSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          context: contextPayload,
        }),
      });

      const data = (await response.json()) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) {
        throw new Error(data.error || `Assistant request failed (${response.status})`);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: data.reply as string,
        },
      ]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach assistant.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end overflow-hidden overscroll-none bg-[#11161C]/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assistant-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full max-h-dvh w-full max-w-md flex-col overflow-hidden border-l border-[#E2E5E9] bg-white shadow-xl">
        {/* Drawer Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#E2E5E9] px-5 py-4">
          <div>
            <h2
              id="assistant-drawer-title"
              className="font-display text-base font-bold text-[#11161C]"
            >
              Air Quality Assistant
            </h2>
            <p className="text-xs text-[#64748B]">
              Grounded in {contextPayload.cityName} live station telemetry
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close air quality assistant"
            className="rounded-md p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#11161C] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Live Context Injection Summary */}
        <div className="shrink-0 border-b border-[#E2E5E9] bg-[#F8F9FA] px-5 py-3 text-xs text-[#374151]">
          <div className="flex items-center justify-between gap-2 font-mono">
            <span className={contextPayload.currentAqi > 150 ? 'font-semibold text-[#B91C1C]' : ''}>
              {contextPayload.cityName} · AQI {contextPayload.currentAqi}
            </span>
            <span>Driver: {contextPayload.dominantPollutant}</span>
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            Profile: {ACTIVITY_LABELS[contextPayload.activity]} ·{' '}
            {SENSITIVITY_LABELS[contextPayload.sensitivity]} · Best slot {contextPayload.bestWindowLabel}
          </div>
          {contextPayload.currentAqi > 150 && (
            <div className="mt-2 flex items-center gap-1.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-semibold text-[#991B1B]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
              <span>Health Alert: {contextPayload.severityLabel} air — outdoor protection advised</span>
            </div>
          )}
        </div>

        {/* Messages Thread */}
        <div
          ref={messagesContainerRef}
          data-testid="assistant-messages-scroll"
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4"
        >
          {messages.length === 0 && (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-[#4B5563]">
                Ask a question about {contextPayload.cityName}&apos;s current pollutant mix, commute timing, or neighborhood advisory. Live readings and your sensitivity profile are automatically attached.
              </p>

              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-medium text-[#64748B]">
                  Quick Prompts
                </div>
                <div className="flex flex-col gap-2">
                  {QUICK_PROMPTS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void sendPrompt(chip)}
                      disabled={isSending}
                      className="rounded-lg border border-[#E2E5E9] bg-[#F9FAFB] px-3 py-2 text-left text-xs font-medium text-[#11161C] hover:border-[#1D4ED8] hover:bg-white transition-colors"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <span className="mb-1 text-[11px] font-medium text-[#64748B]">
                {msg.role === 'user' ? 'You' : 'VayuPulse Advisor'}
              </span>
              <div
                className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#11161C] text-white'
                    : 'border border-[#E2E5E9] bg-[#F8F9FA] text-[#11161C]'
                }`}
              >
                {msg.role === 'assistant'
                  ? renderFormattedAssistantText(msg.text)
                  : msg.text}
              </div>
            </div>
          ))}

          {isSending && (
            <div className="flex items-start gap-2 text-xs text-[#64748B]">
              <span>Thinking...</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
            >
              {errorMsg}
            </div>
          )}

        </div>

        {/* Input Form + Quick Chips when conversation started */}
        <div className="shrink-0 border-t border-[#E2E5E9] bg-white p-4">
          {messages.length > 0 && (
            <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1">
              {QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void sendPrompt(chip)}
                  disabled={isSending}
                  className="rounded-md border border-[#E2E5E9] bg-[#F9FAFB] px-2.5 py-1 text-[11px] font-medium text-[#374151] hover:border-[#1D4ED8] hover:text-[#11161C] whitespace-nowrap shrink-0"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <label htmlFor="assistant-message-input" className="sr-only">
              Ask about air quality in {contextPayload.cityName}
            </label>
            <input
              ref={inputRef}
              id="assistant-message-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask about ${contextPayload.cityName} air quality...`}
              disabled={isSending}
              className="flex-1 rounded-md border border-[#D1D5DB] bg-[#F9FAFB] px-3 py-2 text-xs text-[#11161C] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              aria-label="Send question"
              className="inline-flex items-center justify-center rounded-md bg-[#1D4ED8] p-2 text-white hover:bg-[#1E40AF] disabled:opacity-50 transition-colors shrink-0"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
