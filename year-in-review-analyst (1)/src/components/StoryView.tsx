import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Layers,
  LayoutList,
  Loader2,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  AnalysisResult,
  InsightItem,
  NextYearPlan,
  ShareableStory,
  SourceItem,
} from '../types';
import { storyToMarkdown } from '../utils/parser';
import {
  buildPrivateLeakSignatures,
  sanitizeStoryInCode,
  textLeaksPrivateInfo,
} from '../utils/verification';
import { EmptyStateIllustration } from './EmptyStateIllustration';

interface StoryViewProps {
  story: ShareableStory | null;
  analysis: AnalysisResult | null;
  plan: NextYearPlan | null;
  items: SourceItem[];
  dirtyStory: boolean;
  isAnalyzing: boolean;
  isRegenerating: boolean;
  storyError: string | null;
  onRegenerateStory: () => void;
  onAnalyze: () => void;
  onGoToSources: () => void;
}

type ViewMode = 'deck' | 'scroll';

const CARD_LABELS = [
  'Year Headline',
  'Key Stats',
  'Top 3 Highlights',
  'Biggest Turning Point',
  'Hardest Stretch',
  'Lessons Learned',
  'Next-Year Focus',
];

export const StoryView: React.FC<StoryViewProps> = ({
  story,
  analysis,
  plan,
  items,
  dirtyStory,
  isAnalyzing,
  isRegenerating,
  storyError,
  onRegenerateStory,
  onAnalyze,
  onGoToSources,
}) => {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('deck');
  const [activeIndex, setActiveIndex] = useState(0);
  const deckRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const programmaticTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (scrollRafRef.current !== null) window.cancelAnimationFrame(scrollRafRef.current);
      if (programmaticTimerRef.current !== null) window.clearTimeout(programmaticTimerRef.current);
    };
  }, []);

  const privateItems = useMemo(() => items.filter((i) => i.isPrivate), [items]);
  const publicItems = useMemo(() => items.filter((i) => !i.isPrivate), [items]);
  const privateIds = useMemo(() => new Set(privateItems.map((i) => i.id)), [privateItems]);
  const privateSignatures = useMemo(
    () => buildPrivateLeakSignatures(privateItems, publicItems),
    [privateItems, publicItems]
  );
  const shareableCount = publicItems.length;

  // Code-level defense-in-depth scrubbing checking IDs AND private text/figures
  const { safeStory, strippedCount } = useMemo(
    () => sanitizeStoryInCode(story, items),
    [story, items]
  );

  const totalStripped = strippedCount + (story?.strippedForPrivacyCount || 0);

  // Helper to ensure supplemental insight cards NEVER leak private data
  const isSafeInsight = useCallback(
    (ins: InsightItem) => {
      const citations = Array.isArray(ins.citations) ? ins.citations : [];
      if (citations.some((c) => privateIds.has(c.itemId))) return false;
      return !textLeaksPrivateInfo(`${ins.title} ${ins.claim} ${ins.whyItMatters}`, privateSignatures);
    },
    [privateIds, privateSignatures]
  );

  // Card 4: Biggest Turning Point (strictly non-private)
  const turningPointCard = useMemo(() => {
    const safeTp = (analysis?.turningPoints || []).filter(isSafeInsight);
    const chosen = safeTp.find((t) => t.evidenceStrength === 'strong') || safeTp[0];
    if (chosen) {
      const cites = Array.isArray(chosen.citations) ? chosen.citations : [];
      const history = Array.isArray(chosen.revisionHistory) ? chosen.revisionHistory : [];
      return {
        title: chosen.title,
        body: chosen.claim,
        sub: chosen.whyItMatters,
        dateLabel: cites[0]?.date || 'Turning Point',
        revised: Boolean(chosen.revisedAfterChallenge || history.length > 0),
      };
    }
    const fallbackHighlight = (safeStory?.highlights || [])[0];
    if (fallbackHighlight) {
      return {
        title: fallbackHighlight.title,
        body: fallbackHighlight.summary,
        sub: '',
        dateLabel: fallbackHighlight.dateLabel,
        revised: Boolean(fallbackHighlight.revisedAfterChallenge),
      };
    }
    return {
      title: 'A quieter shift across the year',
      body: 'No single shareable turning point stood out strongly in the open records provided.',
      sub: 'Add dated notes or unmark an entry to spotlight a pivotal decision.',
      dateLabel: safeStory?.periodLabel || 'Open Records',
      revised: false,
    };
  }, [analysis, safeStory, isSafeInsight]);

  // Card 5: Hardest Stretch (strictly non-private)
  const hardestStretchCard = useMemo(() => {
    const strainedMonths = (analysis?.monthlyActivity || [])
      .filter((m) => m && m.toneScore < 0)
      .sort((a, b) => a.toneScore - b.toneScore);

    const safeChallenges = [
      ...(analysis?.blindSpots || []),
      ...(analysis?.patterns || []),
    ].filter(isSafeInsight);

    const strainedInsight =
      safeChallenges.find((i) =>
        /drain|burn|stress|wall|friction|late|churn|missed|overload|fatigue|struggl|stalled|spike/i.test(
          `${i.title} ${i.claim}`
        )
      ) || safeChallenges[0];

    if (strainedInsight) {
      const cites = Array.isArray(strainedInsight.citations) ? strainedInsight.citations : [];
      const history = Array.isArray(strainedInsight.revisionHistory) ? strainedInsight.revisionHistory : [];
      return {
        title: strainedInsight.title,
        body: strainedInsight.claim,
        sub: strainedInsight.whyItMatters,
        dateLabel: strainedMonths[0]?.month || cites[0]?.date || 'High-friction period',
        revised: Boolean(strainedInsight.revisedAfterChallenge || history.length > 0),
      };
    }

    if (strainedMonths[0]) {
      return {
        title: `Most demanding stretch: ${strainedMonths[0].month}`,
        body: strainedMonths[0].label,
        sub: 'Inferred strictly from dated non-private records.',
        dateLabel: strainedMonths[0].month,
        revised: false,
      };
    }

    return {
      title: 'No major strain flagged in open records',
      body: 'Your shareable entries did not document a sharp low point, or harder moments are intentionally kept Private.',
      sub: 'Your privacy settings keep sensitive stretches strictly out of this story.',
      dateLabel: safeStory?.periodLabel || 'Open Records',
      revised: false,
    };
  }, [analysis, safeStory, isSafeInsight]);

  // Card 7: Next-Year Focus (strictly non-private goals)
  const nextYearFocusItems = useMemo(() => {
    if (!plan) return [];
    const pool = [
      ...(plan.startExperiment || []),
      ...(plan.keepDoing || []),
      ...(plan.stopReduce || []),
    ];
    return pool
      .filter((g) => {
        if ((g.linkedItemIds || []).some((id) => privateIds.has(id))) return false;
        return !textLeaksPrivateInfo(`${g.title} ${g.detail}`, privateSignatures);
      })
      .slice(0, 3)
      .map((g) => ({
        label: g.title,
        detail: g.detail,
        revised: Boolean(g.updatedFromChallenge),
      }));
  }, [plan, privateIds, privateSignatures]);

  const scrollToCardIndex = useCallback((idx: number) => {
    const container = deckRef.current;
    if (!container) return;
    const target = container.children[idx] as HTMLElement | undefined;
    if (!target) return;

    isProgrammaticScrollRef.current = true;
    if (programmaticTimerRef.current !== null) {
      window.clearTimeout(programmaticTimerRef.current);
    }
    container.scrollTo({
      left: target.offsetLeft,
      behavior: 'smooth',
    });
    programmaticTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
      programmaticTimerRef.current = null;
    }, 450);
  }, []);

  const goToCard = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(6, idx));
      setActiveIndex(clamped);
      scrollToCardIndex(clamped);
    },
    [scrollToCardIndex]
  );

  // Keyboard navigation in Deck mode (no tear-down on every card change)
  const hasSafeStory = Boolean(safeStory);
  useEffect(() => {
    if (viewMode !== 'deck' || !hasSafeStory) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => {
          const next = Math.min(6, prev + 1);
          scrollToCardIndex(next);
          return next;
        });
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => {
          const next = Math.max(0, prev - 1);
          scrollToCardIndex(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, hasSafeStory, scrollToCardIndex]);

  const handleDeckScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current || scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const container = deckRef.current;
      if (!container || container.clientWidth === 0) return;
      const first = container.children[0] as HTMLElement | undefined;
      const step = first ? first.offsetWidth + 16 : container.clientWidth;
      if (step <= 0) return;
      const nextIdx = Math.max(0, Math.min(6, Math.round(container.scrollLeft / step)));
      setActiveIndex((prev) => (prev === nextIdx ? prev : nextIdx));
    });
  }, []);

  const handleCopyMarkdown = async () => {
    if (!safeStory) return;
    const md = storyToMarkdown(safeStory, privateItems.length, {
      turningPoint: {
        title: turningPointCard.title,
        body: turningPointCard.body,
        dateLabel: turningPointCard.dateLabel,
      },
      hardestStretch: {
        title: hardestStretchCard.title,
        body: hardestStretchCard.body,
        dateLabel: hardestStretchCard.dateLabel,
      },
      nextYearFocus: nextYearFocusItems,
    });
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2200);
    } catch {
      // Clipboard blocked
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (isAnalyzing || isRegenerating) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6" aria-busy="true">
        <div className="h-14 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 animate-pulse" />
        <div className="h-[460px] rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-8 sm:p-14 flex flex-col justify-between animate-pulse">
          <div className="h-4 w-36 rounded bg-white/15" />
          <div className="space-y-4 max-w-2xl">
            <div className="h-12 w-4/5 rounded bg-white/20" />
            <div className="h-6 w-2/3 rounded bg-white/15" />
          </div>
          <div className="h-4 w-56 rounded bg-white/15" />
        </div>
      </div>
    );
  }

  if (!safeStory) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-5">
        <EmptyStateIllustration variant="story" />
        <div className="space-y-2">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-serif">
            No shareable story yet
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Run analysis to generate a 7-card Year-in-Review Story. Anything marked Private is filtered out in code before calling Gemini.
          </p>
        </div>

        {storyError && (
          <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-left space-y-2.5">
            <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{storyError}</p>
            <button
              type="button"
              onClick={onAnalyze}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-rose-600 text-white hover:bg-rose-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={items.length === 0 ? onGoToSources : onAnalyze}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <span>{items.length === 0 ? 'Go to Sources' : 'Analyze Year'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const cardShellClass =
    'story-print-card print-break-inside-avoid rounded-3xl p-8 sm:p-12 lg:p-16 text-white flex flex-col justify-between min-h-[480px] sm:min-h-[540px] w-full shrink-0 snap-start shadow-xl overflow-hidden relative';

  const safeStats = safeStory.keyStats || [];
  const top3Highlights = (safeStory.highlights || []).slice(0, 3);
  const safeLessons = (safeStory.lessons || []).slice(0, 3);

  const cards: React.ReactNode[] = [
    // 1. Year Headline
    <section
      key="card-1"
      className={`${cardShellClass} bg-gradient-to-br from-slate-950 via-indigo-900 to-violet-950`}
    >
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-indigo-500/25 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-violet-500/20 blur-3xl" aria-hidden="true" />

      <div className="relative flex items-center justify-between gap-4 text-xs font-mono text-indigo-200/90">
        <span>01 / 07 · Year Headline</span>
        <span>{safeStory.periodLabel}</span>
      </div>

      <div className="relative space-y-6 max-w-3xl py-8">
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-medium tracking-tight font-serif leading-[1.03] text-balance">
          {safeStory.title}
        </h1>
        <p className="text-lg sm:text-2xl text-indigo-100/90 leading-relaxed max-w-2xl">
          {safeStory.subtitle}
        </p>
      </div>

      <p className="relative text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-2xl font-serif italic">
        {safeStory.editorialLead}
      </p>
    </section>,

    // 2. Key Stats (big numbers)
    <section
      key="card-2"
      className={`${cardShellClass} bg-gradient-to-br from-indigo-600 via-indigo-800 to-slate-950`}
    >
      <div className="pointer-events-none absolute -top-20 right-10 w-80 h-80 rounded-full bg-sky-400/20 blur-3xl" aria-hidden="true" />

      <div className="relative flex items-center justify-between gap-4 text-xs font-mono text-indigo-100/85">
        <span>02 / 07 · Key Stats</span>
        <span>Shareable records only</span>
      </div>

      <div className="relative space-y-8 py-6">
        <h2 className="text-3xl sm:text-4xl font-serif font-medium tracking-tight">
          The year in numbers
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {(safeStats.length > 0
            ? safeStats.slice(0, 4)
            : [
                {
                  label: 'Shareable entries',
                  value: String(shareableCount),
                  context: 'Non-private sources reflected here.',
                },
              ]
          ).map((stat, idx) => (
            <div key={`${stat.label}-${idx}`} className="space-y-2 border-t border-white/25 pt-4">
              <div className="text-5xl sm:text-6xl lg:text-7xl font-semibold tracking-tight font-serif tabular-nums leading-none">
                {stat.value}
              </div>
              <div className="text-sm font-semibold text-white pt-1.5">{stat.label}</div>
              <p className="text-xs leading-relaxed text-indigo-100/85">{stat.context}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="relative text-xs font-mono text-indigo-100/75">
        All figures grounded strictly in open, non-private sources.
      </div>
    </section>,

    // 3. Top 3 Highlights
    <section
      key="card-3"
      className={`${cardShellClass} bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-950`}
    >
      <div className="pointer-events-none absolute bottom-0 right-0 w-80 h-80 rounded-full bg-emerald-500/20 blur-3xl" aria-hidden="true" />

      <div className="relative flex items-center justify-between gap-4 text-xs font-mono text-emerald-200/85">
        <span>03 / 07 · Top 3 Highlights</span>
        <span>Standout moments</span>
      </div>

      <div className="relative space-y-6 py-6">
        <h2 className="text-3xl sm:text-4xl font-serif font-medium tracking-tight">
          Moments worth keeping
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {top3Highlights.length === 0 ? (
            <p className="text-sm text-slate-300 lg:col-span-3">
              No shareable highlights available yet — unmark a source entry and rewrite the story.
            </p>
          ) : (
            top3Highlights.map((h, idx) => (
              <div
                key={`${h.title}-${idx}`}
                className="flex flex-col justify-between gap-3 border-t border-emerald-400/30 pt-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono text-xs text-emerald-300 tabular-nums">
                    <span>0{idx + 1} · {h.dateLabel}</span>
                    {h.revisedAfterChallenge && (
                      <span className="inline-flex items-center gap-1 font-sans text-[10px] text-indigo-200">
                        <CheckCircle2 className="w-3 h-3" />
                        Revised
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-semibold leading-snug">{h.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-200/85">{h.summary}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="text-xs font-mono text-emerald-200/65">
        Curated from verified shareable entries.
      </div>
    </section>,

    // 4. Biggest Turning Point
    <section
      key="card-4"
      className={`${cardShellClass} bg-gradient-to-br from-violet-950 via-indigo-950 to-slate-950`}
    >
      <div className="pointer-events-none absolute -top-20 -left-16 w-72 h-72 rounded-full bg-fuchsia-500/20 blur-3xl" aria-hidden="true" />

      <div className="relative flex items-center justify-between gap-4 text-xs font-mono text-violet-200/85">
        <span>04 / 07 · Biggest Turning Point</span>
        <span>{turningPointCard.dateLabel}</span>
      </div>

      <div className="relative space-y-5 max-w-3xl py-8">
        {turningPointCard.revised && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Revised after your challenge</span>
          </div>
        )}
        <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-medium leading-[1.08] tracking-tight text-balance">
          {turningPointCard.title}
        </h2>
        <p className="text-base sm:text-xl leading-relaxed text-indigo-100/90 max-w-2xl">
          {turningPointCard.body}
        </p>
      </div>

      <p className="relative text-sm text-violet-200/85 max-w-2xl">
        {turningPointCard.sub}
      </p>
    </section>,

    // 5. Hardest Stretch
    <section
      key="card-5"
      className={`${cardShellClass} bg-gradient-to-br from-slate-950 via-stone-900 to-amber-950`}
    >
      <div className="pointer-events-none absolute -bottom-24 right-0 w-80 h-80 rounded-full bg-amber-500/20 blur-3xl" aria-hidden="true" />

      <div className="relative flex items-center justify-between gap-4 text-xs font-mono text-amber-200/85">
        <span>05 / 07 · Hardest Stretch</span>
        <span>{hardestStretchCard.dateLabel}</span>
      </div>

      <div className="relative space-y-5 max-w-3xl py-8">
        {hardestStretchCard.revised && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Revised after your challenge</span>
          </div>
        )}
        <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-medium leading-[1.08] tracking-tight text-balance">
          {hardestStretchCard.title}
        </h2>
        <p className="text-base sm:text-xl leading-relaxed text-slate-200/90 max-w-2xl">
          {hardestStretchCard.body}
        </p>
      </div>

      <p className="relative text-sm text-amber-100/80 max-w-2xl">
        {hardestStretchCard.sub}
      </p>
    </section>,

    // 6. Lessons Learned
    <section
      key="card-6"
      className={`${cardShellClass} bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950`}
    >
      <div className="flex items-center justify-between gap-4 text-xs font-mono text-indigo-200/80">
        <span>06 / 07 · Lessons Learned</span>
        <span>Carried forward</span>
      </div>

      <div className="space-y-6 py-6">
        <h2 className="text-2xl sm:text-3xl font-serif font-medium tracking-tight">
          What stuck with us
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {safeLessons.map((lesson, idx) => (
            <div key={`${lesson.headline}-${idx}`} className="border-t border-indigo-400/35 pt-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 font-mono text-xs text-indigo-300 tabular-nums">
                <span>Lesson 0{idx + 1}</span>
                {lesson.revisedAfterChallenge && (
                  <span className="font-sans text-[10px]">Revised</span>
                )}
              </div>
              <h3 className="text-xl font-serif font-medium leading-snug">{lesson.headline}</h3>
              <p className="text-sm leading-relaxed text-slate-200/85">{lesson.body}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="text-xs font-mono text-indigo-200/70">
        Honest takeaways drawn from the evidence above.
      </div>
    </section>,

    // 7. Next-Year Focus
    <section
      key="card-7"
      className={`${cardShellClass} bg-gradient-to-br from-indigo-900 via-slate-900 to-emerald-950`}
    >
      <div className="flex items-center justify-between gap-4 text-xs font-mono text-emerald-200/80">
        <span>07 / 07 · Next-Year Focus</span>
        <span>Looking ahead</span>
      </div>

      <div className="space-y-6 py-6">
        <p className="text-2xl sm:text-3xl lg:text-4xl font-serif italic leading-snug max-w-3xl text-balance">
          &ldquo;{safeStory.closingReflection}&rdquo;
        </p>

        {nextYearFocusItems.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4">
            {nextYearFocusItems.map((focus, idx) => (
              <div key={`${focus.label}-${idx}`} className="border-t border-white/25 pt-3.5 space-y-1.5">
                <div className="flex items-center gap-2 font-mono text-xs text-emerald-300 tabular-nums">
                  <span>Focus 0{idx + 1}</span>
                  {focus.revised && (
                    <span className="font-sans text-[10px] text-indigo-200">Revised</span>
                  )}
                </div>
                <h3 className="text-base font-semibold text-white">{focus.label}</h3>
                <p className="text-xs leading-relaxed text-slate-200/85">{focus.detail}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="text-xs font-mono text-emerald-200/75">
        Privacy-safe export · {privateItems.length} private {privateItems.length === 1 ? 'item' : 'items'} excluded
      </div>
    </section>,
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-5">
      {/* Mandatory Green Privacy Check Banner (pinned right at the top!) */}
      <div className="px-4 py-3.5 rounded-xl border border-emerald-300 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
              Privacy Check: {privateItems.length} private {privateItems.length === 1 ? 'item' : 'items'} excluded
            </p>
            <p className="text-xs text-emerald-800/85 dark:text-emerald-300/80">
              Filtered out in code before calling Gemini ({shareableCount} shareable {shareableCount === 1 ? 'source' : 'sources'} used).
              {totalStripped > 0
                ? ` ${totalStripped} matching ${totalStripped === 1 ? 'block was' : 'blocks were'} also stripped.`
                : ' Zero private quotes, stats, or themes appear in any card below.'}
            </p>
          </div>
        </div>
      </div>

      {/* Toolbar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Deck / Scroll toggle */}
          <div
            role="tablist"
            aria-label="Story display mode"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800"
          >
            <button
              role="tab"
              type="button"
              aria-selected={viewMode === 'deck'}
              onClick={() => setViewMode('deck')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                viewMode === 'deck'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Swipe Deck</span>
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={viewMode === 'scroll'}
              onClick={() => setViewMode('scroll')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                viewMode === 'scroll'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Scroll All</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onRegenerateStory}
            disabled={isRegenerating || shareableCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-indigo-400 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {isRegenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            <span>{dirtyStory ? 'Refresh Story' : 'Rewrite'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied!' : 'Copy as Markdown'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {/* Inline error with Retry */}
      {storyError && (
        <div className="no-print px-4 py-3 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{storyError}</p>
          <button
            type="button"
            onClick={onRegenerateStory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-rose-600 text-white hover:bg-rose-700 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {shareableCount === 0 ? (
        <div className="px-4 py-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
          Every entry is currently marked Private. Unmark at least one source entry to publish a shareable story.
        </div>
      ) : (
        <div className="space-y-4">
          {/* 7-segment story progress bar (Deck mode only) */}
          {viewMode === 'deck' && (
            <div className="no-print grid grid-cols-7 gap-1.5" role="group" aria-label="Story progress">
              {CARD_LABELS.map((label, idx) => (
                <button
                  key={`bar-${label}`}
                  type="button"
                  onClick={() => goToCard(idx)}
                  aria-label={`Jump to card ${idx + 1}: ${label}`}
                  title={`${idx + 1}. ${label}`}
                  className={`h-1.5 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    idx <= activeIndex
                      ? 'bg-indigo-600 dark:bg-indigo-400'
                      : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Single DOM mount for all 7 cards (Deck scrolls horizontally, Scroll/Print stacks vertically) */}
          <div
            ref={deckRef}
            onScroll={viewMode === 'deck' ? handleDeckScroll : undefined}
            className={
              viewMode === 'deck'
                ? 'story-print-stack relative flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 clean-scroll scroll-smooth'
                : 'story-print-stack space-y-6'
            }
          >
            {cards.map((card, i) => (
              <div
                key={`story-slot-${i}`}
                className={viewMode === 'deck' ? 'w-full shrink-0 snap-start' : 'w-full'}
              >
                {card}
              </div>
            ))}
          </div>

          {/* Deck Controls: Prev / Progress Dots / Next */}
          {viewMode === 'deck' && (
            <div className="no-print flex flex-wrap items-center justify-between gap-4 pt-1">
              <button
                type="button"
                onClick={() => goToCard(Math.max(0, activeIndex - 1))}
                disabled={activeIndex === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <div className="flex flex-col items-center gap-2">
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Story cards">
                  {CARD_LABELS.map((label, idx) => (
                    <button
                      key={label}
                      role="tab"
                      type="button"
                      aria-selected={activeIndex === idx}
                      aria-label={`Card ${idx + 1}: ${label}`}
                      title={`${idx + 1}. ${label}`}
                      onClick={() => goToCard(idx)}
                      className={`h-2 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        activeIndex === idx
                          ? 'w-7 bg-indigo-600 dark:bg-indigo-400'
                          : 'w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeIndex + 1} / 7 · {CARD_LABELS[activeIndex]}
                </span>
              </div>

              <button
                type="button"
                onClick={() => goToCard(Math.min(6, activeIndex + 1))}
                disabled={activeIndex === 6}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
