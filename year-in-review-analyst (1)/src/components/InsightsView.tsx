import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSearch,
  History,
  Lock,
  MessageSquareWarning,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  AnalysisResult,
  InsightCategory,
  InsightItem,
  MonthlyMetric,
  SourceItem,
} from '../types';
import {
  buildPrivateLeakSignatures,
  evaluateCitationsAndStrength,
  textLeaksPrivateInfo,
} from '../utils/verification';
import { EmptyStateIllustration } from './EmptyStateIllustration';

interface InsightsViewProps {
  analysis: AnalysisResult | null;
  items: SourceItem[];
  isAnalyzing: boolean;
  analyzeError: string | null;
  dirtyInsights: boolean;
  onAnalyze: () => void;
  onGoToSources: () => void;
  onChallengeInsight: (insight: InsightItem) => void;
  onOpenSourceItem: (itemId: string) => void;
}

const CATEGORY_TABS: { id: InsightCategory; label: string }[] = [
  { id: 'pattern', label: 'Patterns' },
  { id: 'turning_point', label: 'Turning Points' },
  { id: 'blind_spot', label: 'Blind Spots' },
];

const MonthlyTimelineChart: React.FC<{ data: MonthlyMetric[] }> = ({ data }) => {
  if (!data || data.length === 0) return null;
  const maxEntries = Math.max(...data.map((d) => d.entryCount || 1), 1);

  return (
    <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Monthly Record Coverage & Tone
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Derived strictly from dated source entries
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-10 lg:grid-cols-12 gap-2 items-end pt-2">
        {data.map((m) => {
          const heightPct = Math.max(14, Math.round((m.entryCount / maxEntries) * 100));
          const barColor =
            m.toneScore >= 1
              ? 'bg-emerald-500/85 dark:bg-emerald-500/80'
              : m.toneScore <= -1
              ? 'bg-amber-500/85 dark:bg-amber-500/80'
              : 'bg-indigo-500/80 dark:bg-indigo-400/80';

          return (
            <div key={m.month} className="flex flex-col items-center gap-1.5" title={`${m.month}: ${m.label} (${m.entryCount} records)`}>
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {m.entryCount}
              </span>
              <div className="w-full h-20 flex items-end justify-center bg-slate-100/80 dark:bg-slate-800/60 rounded-md overflow-hidden p-1">
                <div
                  className={`w-full rounded-sm transition-all duration-300 ${barColor}`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                {m.month.replace(/^20\d{2}-/, '')}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/85" />
          Constructive / upbeat
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500/80" />
          Neutral / mixed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500/85" />
          Strained / high-friction
        </span>
      </div>
    </div>
  );
};

const InsightCard: React.FC<{
  insight: InsightItem;
  items: SourceItem[];
  privateIds: Set<string>;
  privateSignatures: string[];
  onChallenge: (insight: InsightItem) => void;
  onOpenSourceItem: (itemId: string) => void;
  onReanalyze: () => void;
}> = ({
  insight,
  items,
  privateIds,
  privateSignatures,
  onChallenge,
  onOpenSourceItem,
  onReanalyze,
}) => {
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Live verbatim check against currently uploaded items
  const verifiedState = useMemo(
    () =>
      evaluateCitationsAndStrength(
        insight.citations,
        insight.evidenceStrength,
        insight.limitationNote,
        items
      ),
    [insight.citations, insight.evidenceStrength, insight.limitationNote, items]
  );

  // Immediate complete redaction if insight cites a Private item OR leaks distinctive private text
  const citesPrivate = verifiedState.citations.some((c) => privateIds.has(c.itemId));
  const leaksPrivateText = textLeaksPrivateInfo(
    `${insight.title} ${insight.claim} ${insight.whyItMatters}`,
    privateSignatures
  );
  const isRedacted = citesPrivate || leaksPrivateText;

  if (isRedacted) {
    return (
      <article className="redacted-stripe rounded-xl border border-amber-300/80 dark:border-amber-900/70 bg-slate-50 dark:bg-slate-950/60 p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
            <Lock className="w-3.5 h-3.5" />
            <span>Redacted · References a Private entry</span>
          </div>
          <button
            type="button"
            onClick={onReanalyze}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Re-analyze without private items
          </button>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 font-mono select-none tracking-tight">
          ██████████████ ██████████ ██████████████████
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          This insight was automatically masked because one of its cited sources is marked Private. It is excluded from your Shareable Story.
        </p>
      </article>
    );
  }

  const isThin = verifiedState.evidenceStrength === 'thin';
  const primaryCitation = verifiedState.citations[0];
  const revisionHistory = Array.isArray(insight.revisionHistory) ? insight.revisionHistory : [];
  const wasRevised = Boolean(insight.revisedAfterChallenge || revisionHistory.length > 0);
  const evidenceLabel =
    verifiedState.evidenceStrength === 'strong'
      ? 'Strong evidence'
      : verifiedState.evidenceStrength === 'moderate'
      ? 'Moderate evidence'
      : 'Thin Evidence';

  return (
    <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
      {/* Top quiet metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span
            className={
              isThin
                ? 'font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1'
                : verifiedState.evidenceStrength === 'strong'
                ? 'font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1'
                : 'font-medium text-slate-600 dark:text-slate-300'
            }
          >
            {isThin && <AlertTriangle className="w-3.5 h-3.5" />}
            {verifiedState.evidenceStrength === 'strong' && <ShieldCheck className="w-3.5 h-3.5" />}
            {evidenceLabel}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {verifiedState.citations.length} {verifiedState.citations.length === 1 ? 'citation' : 'citations'}
          </span>
          {wasRevised && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Revised after your challenge
              </span>
            </>
          )}
        </div>
      </div>

      {/* Main content */}
      <div className="space-y-2">
        <h3 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {insight.title}
        </h3>
        <p className="text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
          {insight.claim}
        </p>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          <span className="font-medium text-slate-800 dark:text-slate-200">Why it matters: </span>
          {insight.whyItMatters}
        </p>
      </div>

      {/* Always-visible compact Evidence preview line (exact source, date & verbatim indicator) */}
      {primaryCitation && (
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
          <button
            type="button"
            onClick={() => onOpenSourceItem(primaryCitation.itemId)}
            className="text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium underline-offset-2 hover:underline"
          >
            {primaryCitation.sourceTitle}
          </button>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{primaryCitation.date}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{primaryCitation.lineRef}</span>
          <span aria-hidden="true">·</span>
          <span
            className={
              primaryCitation.verifiedVerbatim
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400 font-medium'
            }
          >
            {primaryCitation.verifiedVerbatim ? 'Verbatim snippet verified' : 'Snippet not found verbatim'}
          </span>
        </div>
      )}

      {/* Explicit Thin Evidence Warning Box */}
      {isThin && (
        <div className="px-4 py-3 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
            <span className="font-semibold">Thin Evidence: </span>
            {verifiedState.limitationNote ||
              'The uploaded records do not contain enough verbatim evidence to state this conclusively.'}
          </div>
        </div>
      )}

      {/* Action row: Clickable Evidence Badge + Revision history + Challenge button */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEvidenceOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
          >
            <FileSearch className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>
              Evidence Badge ({verifiedState.citations.length})
            </span>
            {evidenceOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {revisionHistory.length > 0 && (
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <History className="w-3.5 h-3.5" />
              <span>Revisions ({revisionHistory.length})</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onChallenge({ ...insight, citations: verifiedState.citations })}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
        >
          <MessageSquareWarning className="w-3.5 h-3.5" />
          <span>Challenge this Insight</span>
        </button>
      </div>

      {/* Expanded Evidence Citations */}
      {evidenceOpen && (
        <div className="space-y-2.5 pt-2">
          {verifiedState.citations.length === 0 ? (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Thin Evidence: No direct snippet citations attached.
            </p>
          ) : (
            verifiedState.citations.map((cite, idx) => (
              <div
                key={`${cite.itemId}-${idx}`}
                className={`p-3.5 rounded-lg border text-xs space-y-1.5 ${
                  cite.verifiedVerbatim
                    ? 'border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40'
                    : 'border-amber-200 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/20'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenSourceItem(cite.itemId)}
                    className="font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors text-left"
                  >
                    {cite.sourceTitle}
                  </button>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {cite.date} · {cite.lineRef}
                  </span>
                </div>
                <blockquote className="text-slate-700 dark:text-slate-300 font-mono text-[11px] leading-relaxed">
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
                    : 'Thin Evidence: Snippet could not be matched verbatim in uploaded data.'}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Expanded Revision History */}
      {historyOpen && revisionHistory.length > 0 && (
        <div className="space-y-2.5 pt-2">
          {revisionHistory.map((rev) => (
            <div
              key={rev.id}
              className="p-3.5 rounded-lg border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/20 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-indigo-800 dark:text-indigo-300 font-medium">
                <span>Revised after your challenge</span>
                <span className="font-mono text-[10px] opacity-75">
                  {new Date(rev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <p className="text-slate-700 dark:text-slate-300">&ldquo;{rev.userChallenge}&rdquo;</p>
              <p className="text-slate-600 dark:text-slate-400 pt-1">
                <span className="font-medium text-slate-800 dark:text-slate-200">How AI updated: </span>
                {rev.revisionSummary}
              </p>
            </div>
          ))}
        </div>
      )}
    </article>
  );
};

export const InsightsView: React.FC<InsightsViewProps> = ({
  analysis,
  items,
  isAnalyzing,
  analyzeError,
  dirtyInsights,
  onAnalyze,
  onGoToSources,
  onChallengeInsight,
  onOpenSourceItem,
}) => {
  const [activeCat, setActiveCat] = useState<InsightCategory>('pattern');

  const privateItems = useMemo(() => items.filter((i) => i.isPrivate), [items]);
  const publicItems = useMemo(() => items.filter((i) => !i.isPrivate), [items]);
  const privateIds = useMemo(() => new Set(privateItems.map((i) => i.id)), [privateItems]);
  const privateSignatures = useMemo(
    () => buildPrivateLeakSignatures(privateItems, publicItems),
    [privateItems, publicItems]
  );

  // Compute live thin count via useMemo so verbatim matching does not re-run on unrelated tab/UI renders
  const liveThinCount = useMemo(() => {
    if (!analysis) return 0;
    const all = [
      ...(analysis.patterns || []),
      ...(analysis.turningPoints || []),
      ...(analysis.blindSpots || []),
    ];
    return all.filter(
      (ins) =>
        evaluateCitationsAndStrength(ins.citations, ins.evidenceStrength, ins.limitationNote, items)
          .evidenceStrength === 'thin'
    ).length;
  }, [analysis, items]);

  if (isAnalyzing) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-6" aria-busy="true">
        <div className="space-y-2.5">
          <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-9 w-2/3 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
        </div>
        <div className="h-36 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        <div className="space-y-4">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 animate-pulse">
              <div className="h-3 w-36 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-5 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-5">
        <EmptyStateIllustration variant="insights" />
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-serif">
            No analysis generated yet
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {items.length === 0
              ? 'Upload your files or load one of the 1-click demo years in Sources, then analyze to uncover patterns, turning points, and blind spots.'
              : `You have ${items.length} source entries loaded and ready. Run Gemini analysis to surface evidence-backed insights.`}
          </p>
        </div>

        {analyzeError && (
          <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 text-left space-y-3">
            <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{analyzeError}</p>
            <button
              type="button"
              onClick={onAnalyze}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-rose-600 text-white hover:bg-rose-700 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Analysis</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-center gap-3">
          {items.length === 0 ? (
            <button
              type="button"
              onClick={onGoToSources}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            >
              <span>Go to Sources</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onAnalyze}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            >
              <span>Analyze Year</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const listByCat: Record<InsightCategory, InsightItem[]> = {
    pattern: analysis.patterns || [],
    turning_point: analysis.turningPoints || [],
    blind_spot: analysis.blindSpots || [],
  };

  const activeList = listByCat[activeCat] || [];

  const summaryLeaksPrivate = textLeaksPrivateInfo(
    `${analysis.summary?.headline || ''} ${analysis.summary?.overview || ''}`,
    privateSignatures
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Error with Retry */}
      {analyzeError && (
        <div className="px-4 py-3 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{analyzeError}</p>
          <button
            type="button"
            onClick={onAnalyze}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-rose-600 text-white hover:bg-rose-700 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Stale warning if privacy toggles changed */}
      {dirtyInsights && (
        <div className="px-4 py-3 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            Your source privacy settings or files changed since this analysis ran. Affected cards are immediately redacted — re-analyze to refresh everything cleanly.
          </p>
          <button
            type="button"
            onClick={onAnalyze}
            className="px-3 py-1.5 text-xs font-medium rounded-md bg-amber-600 text-white hover:bg-amber-700 transition-colors whitespace-nowrap"
          >
            Re-analyze Now
          </button>
        </div>
      )}

      {/* Executive Summary */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>{analysis.summary.periodLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{(analysis.analyzedItemIds || []).length} entries analyzed</span>
          {privateIds.size > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{privateIds.size} private</span>
            </>
          )}
          {liveThinCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 dark:text-amber-400 font-medium tabular-nums">
                {liveThinCount} Thin Evidence {liveThinCount === 1 ? 'flag' : 'flags'}
              </span>
            </>
          )}
        </div>

        {summaryLeaksPrivate ? (
          <div className="redacted-stripe p-5 rounded-xl border border-amber-300 dark:border-amber-900/70 space-y-1.5">
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              Summary redacted — references a newly marked Private entry
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Click &ldquo;Re-analyze Now&rdquo; to regenerate the overview excluding all private records.
            </p>
          </div>
        ) : (
          <>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 font-serif text-balance">
              {analysis.summary.headline}
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-3xl">
              {analysis.summary.overview}
            </p>
          </>
        )}

        {analysis.summary.dataQualityNote && (
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-3">
            <span className="font-medium text-slate-700 dark:text-slate-300">Data coverage note: </span>
            {analysis.summary.dataQualityNote}
          </p>
        )}
      </section>

      {/* Monthly Chart */}
      <MonthlyTimelineChart data={analysis.monthlyActivity} />

      {/* Segmented Category Tabs */}
      <section className="space-y-5">
        <div
          role="tablist"
          aria-label="Insight categories"
          className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 w-fit"
        >
          {CATEGORY_TABS.map((tab) => {
            const count = listByCat[tab.id].length;
            const active = activeCat === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveCat(tab.id)}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div key={activeCat} role="tabpanel" className="space-y-4 animate-tab-enter">
          {activeList.map((insight) => (
            <InsightCard
              key={insight.id}
              insight={insight}
              items={items}
              privateIds={privateIds}
              privateSignatures={privateSignatures}
              onChallenge={onChallengeInsight}
              onOpenSourceItem={onOpenSourceItem}
              onReanalyze={onAnalyze}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
