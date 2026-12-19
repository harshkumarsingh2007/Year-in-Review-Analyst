import React, { useEffect, useState } from 'react';
import { Loader2, MessageSquareWarning, RotateCcw, X } from 'lucide-react';

export interface ChallengeTarget {
  type: 'insight' | 'chat';
  id: string;
  title: string;
  claim: string;
  whyItMatters: string;
}

interface ChallengeModalProps {
  target: ChallengeTarget | null;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (userChallenge: string) => Promise<boolean>;
}

const QUICK_PROMPTS = [
  'There is important outside context missing from my notes here.',
  'I disagree with this cause-and-effect link — here is what actually happened.',
  'This conclusion overweights a single rough week.',
];

export const ChallengeModal: React.FC<ChallengeModalProps> = ({
  target,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}) => {
  const [text, setText] = useState('');

  // Clear textarea only when switching to a different target
  useEffect(() => {
    setText('');
  }, [target?.id]);

  // Allow Escape key to close modal when idle
  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, isSubmitting, onClose]);

  if (!target) return null;

  const submitCurrent = async () => {
    if (!text.trim() || isSubmitting) return;
    const ok = await onSubmit(text.trim());
    if (ok) {
      setText('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCurrent();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={() => !isSubmitting && onClose()}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="challenge-modal-title"
        className="relative z-10 w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 shrink-0">
              <MessageSquareWarning className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="challenge-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Challenge this Conclusion
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Push back, add missing context, or correct an assumption. Gemini will re-evaluate and update your card, Q&amp;A context, Next-Year Plan, and Story.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Original claim summary */}
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-1">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {target.title}
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-4">
              {target.claim}
            </p>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="challenge-textarea"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Your pushback or missing context
            </label>
            <textarea
              id="challenge-textarea"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={isSubmitting}
              rows={4}
              placeholder="Example: Actually, Q2 trial drop-off wasn't only pricing confusion — we were also testing a buggy self-serve onboarding form that broke on Safari..."
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 resize-none disabled:opacity-60"
              autoFocus
            />

            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setText((prev) => (prev ? `${prev} ${qp}` : qp))}
                  className="text-[11px] px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left disabled:opacity-50"
                >
                  + {qp}
                </button>
              ))}
            </div>
          </div>

          {/* Loading skeleton strip while Gemini re-evaluates */}
          {isSubmitting && (
            <div className="p-3 rounded-lg border border-indigo-100 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2 animate-pulse" aria-busy="true">
              <div className="h-3 w-40 rounded bg-indigo-200/70 dark:bg-indigo-900/70" />
              <div className="h-3 w-full rounded bg-indigo-200/50 dark:bg-indigo-900/50" />
            </div>
          )}

          {/* Preserves draft & offers explicit Retry */}
          {error && (
            <div className="px-3.5 py-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300 flex flex-wrap items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                disabled={!text.trim() || isSubmitting}
                onClick={() => void submitCurrent()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 text-white hover:bg-rose-700 font-medium whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!text.trim() || isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Re-evaluating...</span>
                </>
              ) : (
                <span>Re-evaluate Conclusion</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
