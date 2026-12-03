import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'Unexpected application error' };
  }

  componentDidCatch(error: Error) {
    console.error('MarketMate ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && parsed.error) {
          friendly = `Database access error (${parsed.operationType || 'read'}): ${parsed.error}`;
        }
      } catch {
        // non-JSON message
      }

      return (
        <div className="min-h-screen bg-[#F4F5FA] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E5F0] rounded-xl p-8 space-y-4">
            <div className="flex items-center gap-3 text-[#1F1B3A]">
              <AlertTriangle className="w-6 h-6 text-[#FF6B4A] shrink-0" />
              <h1 className="text-xl font-bold font-display">Something went wrong</h1>
            </div>
            <p className="text-sm text-[#5A5D76] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1F1B3A] text-white text-sm font-medium hover:bg-[#2d2852] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload MarketMate AI
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
