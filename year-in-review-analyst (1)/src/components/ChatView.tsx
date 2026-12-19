import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSearch,
  Lock,
  MessageSquare,
  MessageSquareWarning,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { ChatMessage, SourceItem } from '../types';
import {
  buildPrivateLeakSignatures,
  evaluateCitationsAndStrength,
  textLeaksPrivateInfo,
} from '../utils/verification';
import { EmptyStateIllustration } from './EmptyStateIllustration';

interface ChatViewProps {
  messages: ChatMessage[];
  items: SourceItem[];
  isSending: boolean;
  onSend: (question: string, isRetry?: boolean) => void;
  onChallengeMessage: (message: ChatMessage) => void;
  onOpenSourceItem: (itemId: string) => void;
  onGoToSources: () => void;
}

const SUGGESTED_QUESTIONS = [
  'Which months drained me most, and why?',
  'Where did I spend or waste the most time?',
  'What decision created the biggest positive shift?',
  'What claims do my records NOT have enough data to answer?',
];

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  items,
  isSending,
  onSend,
  onChallengeMessage,
  onOpenSourceItem,
  onGoToSources,
}) => {
  const [draft, setDraft] = useState('');
  const [openCitations, setOpenCitations] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);

  const privateItems = useMemo(() => items.filter((i) => i.isPrivate), [items]);
  const publicItems = useMemo(() => items.filter((i) => !i.isPrivate), [items]);
  const privateIds = useMemo(() => new Set(privateItems.map((i) => i.id)), [privateItems]);
  const privateSignatures = useMemo(
    () => buildPrivateLeakSignatures(privateItems, publicItems),
    [privateItems, publicItems]
  );

  useEffect(() => {
    if (messages.length === 0 && !isSending) return;
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isSending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isSending || items.length === 0) return;
    onSend(draft.trim(), false);
    setDraft('');
  };

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-5">
        <EmptyStateIllustration variant="chat" />
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-serif">
            Load sources to start asking questions
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Once your files or demo year are loaded, you can interrogate patterns, probe gaps, and challenge any answer.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToSources}
          className="px-5 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
        >
          Go to Sources
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 flex flex-col h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-1 shrink-0">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 font-serif">
          Ask Your Year
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Every reply verifies exact verbatim snippets or shows Thin Evidence. Click &ldquo;Challenge this Insight&rdquo; to push back on any answer.
        </p>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto clean-scroll py-6 space-y-6">
        {messages.length === 0 ? (
          <div className="space-y-5 pt-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Try asking a specific question about your uploaded records:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSend(q, false)}
                  className="p-4 text-left text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              const userMsgLeaks = textLeaksPrivateInfo(msg.content, privateSignatures);
              return (
                <div key={msg.id} className="flex justify-end">
                  <div
                    className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      userMsgLeaks
                        ? 'redacted-stripe border border-amber-300 dark:border-amber-800 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        : 'bg-indigo-600 text-white'
                    }`}
                  >
                    {userMsgLeaks ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                        <Lock className="w-3.5 h-3.5" />
                        Prompt redacted — references a Private entry
                      </span>
                    ) : (
                      msg.content
                    )}
                  </div>
                </div>
              );
            }

            if (msg.isError) {
              return (
                <div
                  key={msg.id}
                  className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-4 py-3.5 text-sm text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-3 max-w-[95%]"
                >
                  <span>{msg.content}</span>
                  {msg.retryQuestion && (
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={() => onSend(msg.retryQuestion!, true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              );
            }

            const verifiedState = evaluateCitationsAndStrength(
              msg.citations,
              msg.evidenceStrength,
              msg.limitationNote,
              items
            );

            // Immediate complete redaction if AI reply cites a Private entry or leaks private text
            const citesPrivate = verifiedState.citations.some((c) => privateIds.has(c.itemId));
            const leaksPrivateText = textLeaksPrivateInfo(
              `${msg.targetTitle || ''} ${msg.content} ${msg.limitationNote || ''}`,
              privateSignatures
            );
            const isRedacted = citesPrivate || leaksPrivateText;

            if (isRedacted) {
              return (
                <article
                  key={msg.id}
                  className="redacted-stripe rounded-xl border border-amber-300/80 dark:border-amber-900/70 bg-slate-50 dark:bg-slate-950/60 p-5 space-y-2 max-w-[95%]"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Redacted · Answer referenced a Private entry</span>
                  </div>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-mono select-none tracking-tight">
                    ██████████ ██████████████ ██████████
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    This response is hidden because a cited source was marked Private. Ask a follow-up question to get an updated answer using only open sources.
                  </p>
                </article>
              );
            }

            const citeCount = verifiedState.citations.length;
            const isOpen = Boolean(openCitations[msg.id]);
            const isThin = verifiedState.evidenceStrength === 'thin';
            const wasRevised = Boolean(
              msg.revisedAfterChallenge || (msg.revisionHistory && msg.revisionHistory.length > 0)
            );

            return (
              <article
                key={msg.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 max-w-[95%]"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {msg.targetTitle || 'Analyst Response'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      isThin
                        ? 'text-amber-700 dark:text-amber-400 font-semibold inline-flex items-center gap-1'
                        : verifiedState.evidenceStrength === 'strong'
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1'
                        : 'text-slate-600 dark:text-slate-300'
                    }
                  >
                    {isThin && <AlertTriangle className="w-3.5 h-3.5" />}
                    {verifiedState.evidenceStrength === 'strong' && <ShieldCheck className="w-3.5 h-3.5" />}
                    {isThin
                      ? 'Thin Evidence'
                      : verifiedState.evidenceStrength === 'strong'
                      ? 'Strong evidence'
                      : 'Moderate evidence'}
                  </span>
                  {wasRevised && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Revised after your challenge
                      </span>
                    </>
                  )}
                </div>

                {/* Safe plain-text paragraph rendering */}
                <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                  {msg.content}
                </div>

                {isThin && (
                  <div className="px-3.5 py-2.5 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="font-semibold">Thin Evidence:</strong>{' '}
                      {verifiedState.limitationNote ||
                        'Cited snippet could not be verified verbatim in the uploaded data.'}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenCitations((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                  >
                    <FileSearch className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Evidence Badge ({citeCount})</span>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => onChallengeMessage({ ...msg, citations: verifiedState.citations })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
                  >
                    <MessageSquareWarning className="w-3.5 h-3.5" />
                    <span>Challenge this Insight</span>
                  </button>
                </div>

                {isOpen && (
                  <div className="space-y-2 pt-1">
                    {citeCount === 0 ? (
                      <p className="text-xs text-amber-700 dark:text-amber-400">
                        Thin Evidence: No direct source citations returned for this reply.
                      </p>
                    ) : (
                      verifiedState.citations.map((cite, idx) => (
                        <div
                          key={`${cite.itemId}-${idx}`}
                          className={`p-3 rounded-lg border text-xs space-y-1 ${
                            cite.verifiedVerbatim
                              ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40'
                              : 'border-amber-200 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenSourceItem(cite.itemId)}
                              className="font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 text-left"
                            >
                              {cite.sourceTitle}
                            </button>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {cite.date} · {cite.lineRef}
                            </span>
                          </div>
                          <blockquote className="font-mono text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                            &ldquo;{cite.snippet}&rdquo;
                          </blockquote>
                          <p
                            className={`text-[11px] font-medium ${
                              cite.verifiedVerbatim
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {cite.verifiedVerbatim
                              ? 'Verified verbatim in uploaded source.'
                              : 'Thin Evidence: Snippet not found verbatim in uploaded data.'}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}

        {isSending && (
          <div
            aria-busy="true"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 max-w-[85%] space-y-2.5 animate-pulse"
          >
            <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="pt-3 border-t border-slate-200 dark:border-slate-800 shrink-0"
      >
        <div className="flex items-end gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 focus-within:ring-2 focus-within:ring-indigo-500/40 focus-within:border-indigo-500">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            rows={1}
            placeholder="Ask a question about your year (e.g., Which months drained me most, and why?)..."
            className="flex-1 px-2.5 py-2 text-sm bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none max-h-32"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isSending}
            aria-label="Send question"
            className="p-2.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors shrink-0"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
