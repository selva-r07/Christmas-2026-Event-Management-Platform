import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `${parsed.error} (${parsed.operationType} on ${parsed.path ?? 'database'})`;
        }
      } catch {
        // Non-JSON message
      }

      return (
        <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-6">
          <div className="apple-card rounded-[22px] max-w-lg w-full p-6 flex flex-col gap-4 border border-danger/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[12px] bg-danger/15 border border-danger/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-danger" />
              </div>
              <div>
                <h1 className="text-[19px] font-semibold text-on-surface tracking-[-0.015em]">
                  Workspace Interrupted
                </h1>
                <p className="text-[13px] text-text-secondary">
                  A data or permission error prevented rendering this view.
                </p>
              </div>
            </div>

            <div className="rounded-[12px] bg-black/50 border border-white/[0.08] p-3.5 text-[13px] text-text-secondary break-words font-mono">
              {friendly}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="apple-btn-primary inline-flex items-center gap-2 min-h-10 px-4 rounded-[11px] text-[14px] font-semibold"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload Workspace</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
