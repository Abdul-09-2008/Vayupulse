import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen items-center justify-center bg-[#F6F7F8] p-6 text-[#11161C]"
        >
          <div className="w-full max-w-md rounded-xl border border-[#FECACA] bg-white p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#991B1B]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
              <span>Unable to render telemetry view</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#4B5563]">
              An unexpected display error occurred while processing the latest readings. Reload the monitor to restore live telemetry.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#11161C] px-4 py-2 text-xs font-medium text-white hover:bg-[#232A34] transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reload Monitor</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
