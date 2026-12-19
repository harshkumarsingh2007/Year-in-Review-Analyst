import React from 'react';
import { AlertCircle, RotateCcw, Trash2 } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  componentStack: string;
}

const STORAGE_KEY = 'year_in_review_analyst_v1';

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      componentStack: '',
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Unhandled application error:', error, info.componentStack);
    this.setState({
      componentStack: info.componentStack || '',
    });
  }

  private handleRetry = (): void => {
    this.setState({
      hasError: false,
      error: null,
      componentStack: '',
    });
  };

  private handleResetAndReload = (): void => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
    this.setState({
      hasError: false,
      error: null,
      componentStack: '',
    });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const message = this.state.error?.message || 'An unexpected rendering error occurred.';

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] px-4 py-12 text-slate-900 dark:text-slate-100">
        <div
          role="alert"
          className="w-full max-w-xl rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl space-y-5"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <h1 className="text-lg font-semibold font-serif text-slate-900 dark:text-slate-50">
                Something went wrong while rendering the app
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                The workspace caught an unexpected error instead of showing a blank screen.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-4">
            <p className="text-xs font-mono font-medium text-rose-900 dark:text-rose-200 break-words">
              {message}
            </p>
          </div>

          {this.state.componentStack && (
            <details className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
              <summary className="text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                Technical details
              </summary>
              <pre className="mt-2 max-h-48 overflow-auto text-[11px] font-mono text-slate-600 dark:text-slate-400 whitespace-pre-wrap break-words">
                {this.state.error?.stack}
                {this.state.componentStack}
              </pre>
            </details>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Reset Saved Session &amp; Reload</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
