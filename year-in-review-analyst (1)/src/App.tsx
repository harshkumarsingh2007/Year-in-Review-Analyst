import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnalysisResult,
  ChallengeRecord,
  ChatMessage,
  InsightItem,
  NextYearPlan,
  PlanGoal,
  RevisionEntry,
  ShareableStory,
  SourceItem,
  WorkspaceState,
  WorkspaceTab,
} from './types';
import {
  PERSONAL_DEMO_ITEMS,
  PERSONAL_DEMO_NAME,
  STARTUP_DEMO_ITEMS,
  STARTUP_DEMO_NAME,
} from './data/demoData';
import {
  askYearAnalyst,
  regenerateNextYearPlan,
  regenerateShareableStory,
  runYearAnalysis,
  submitInsightChallenge,
} from './utils/api';
import {
  buildPrivateLeakSignatures,
  evaluateCitationsAndStrength,
  textLeaksPrivateInfo,
} from './utils/verification';
import { TopNav } from './components/TopNav';
import { SourcesSidebar } from './components/SourcesSidebar';
import { IngestionView } from './components/IngestionView';
import { InsightsView } from './components/InsightsView';
import { ChatView } from './components/ChatView';
import { PlanView } from './components/PlanView';
import { StoryView } from './components/StoryView';
import { ChallengeModal, ChallengeTarget } from './components/ChallengeModal';
import { SourceDetailDrawer } from './components/SourceDetailDrawer';
import { AlertCircle, RotateCcw, X } from 'lucide-react';

const STORAGE_KEY = 'year_in_review_analyst_v1';

const DEFAULT_STATE: WorkspaceState = {
  datasetName: '',
  items: [],
  excludePrivateFromAnalysis: true,
  analysis: null,
  chatMessages: [],
  plan: null,
  story: null,
  challenges: [],
  theme: 'light',
  dirtyInsights: false,
  dirtyPlan: false,
  dirtyStory: false,
};

function normalizeInsightList(raw: unknown): InsightItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is InsightItem => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `insight-${idx}`,
      title: typeof item.title === 'string' ? item.title : 'Untitled Insight',
      claim: typeof item.claim === 'string' ? item.claim : '',
      whyItMatters: typeof item.whyItMatters === 'string' ? item.whyItMatters : '',
      category:
        item.category === 'turning_point' || item.category === 'blind_spot' ? item.category : 'pattern',
      evidenceStrength:
        item.evidenceStrength === 'strong' || item.evidenceStrength === 'moderate' ? item.evidenceStrength : 'thin',
      limitationNote: typeof item.limitationNote === 'string' ? item.limitationNote : '',
      citations: Array.isArray(item.citations) ? item.citations : [],
      revisionHistory: Array.isArray(item.revisionHistory) ? item.revisionHistory : [],
      revisedAfterChallenge: Boolean(item.revisedAfterChallenge),
    }));
}

function normalizeAnalysis(raw: unknown): AnalysisResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Partial<AnalysisResult>;
  const summary = a.summary && typeof a.summary === 'object' ? a.summary : ({} as AnalysisResult['summary']);
  return {
    summary: {
      headline: typeof summary.headline === 'string' ? summary.headline : 'Year in Review Analysis',
      overview: typeof summary.overview === 'string' ? summary.overview : '',
      dataQualityNote: typeof summary.dataQualityNote === 'string' ? summary.dataQualityNote : '',
      periodLabel: typeof summary.periodLabel === 'string' ? summary.periodLabel : 'Uploaded Records',
      thinEvidenceCount: typeof summary.thinEvidenceCount === 'number' ? summary.thinEvidenceCount : 0,
    },
    patterns: normalizeInsightList(a.patterns),
    turningPoints: normalizeInsightList(a.turningPoints),
    blindSpots: normalizeInsightList(a.blindSpots),
    monthlyActivity: Array.isArray(a.monthlyActivity) ? a.monthlyActivity : [],
    analyzedAt: typeof a.analyzedAt === 'string' ? a.analyzedAt : new Date().toISOString(),
    analyzedItemIds: Array.isArray(a.analyzedItemIds) ? a.analyzedItemIds : [],
    excludedPrivateIds: Array.isArray(a.excludedPrivateIds) ? a.excludedPrivateIds : [],
  };
}

function normalizePlan(raw: unknown): NextYearPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<NextYearPlan>;
  const normalizeGoals = (list: unknown): PlanGoal[] =>
    Array.isArray(list) ? list.filter((g): g is PlanGoal => Boolean(g && typeof g === 'object')) : [];
  return {
    yearLabel: typeof p.yearLabel === 'string' ? p.yearLabel : 'Realistic Next-Year Plan',
    keepDoing: normalizeGoals(p.keepDoing),
    stopReduce: normalizeGoals(p.stopReduce),
    startExperiment: normalizeGoals(p.startExperiment),
    quarters: Array.isArray(p.quarters)
      ? p.quarters
          .filter((q) => Boolean(q && typeof q === 'object'))
          .map((q) => ({
            quarter: q.quarter,
            focus: typeof q.focus === 'string' ? q.focus : '',
            goals: normalizeGoals(q.goals),
          }))
      : [],
  };
}

function normalizeStory(raw: unknown): ShareableStory | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<ShareableStory>;
  return {
    title: typeof s.title === 'string' ? s.title : 'Year in Review',
    subtitle: typeof s.subtitle === 'string' ? s.subtitle : '',
    periodLabel: typeof s.periodLabel === 'string' ? s.periodLabel : 'Shareable Edition',
    editorialLead: typeof s.editorialLead === 'string' ? s.editorialLead : '',
    keyStats: Array.isArray(s.keyStats) ? s.keyStats : [],
    highlights: Array.isArray(s.highlights) ? s.highlights : [],
    lessons: Array.isArray(s.lessons) ? s.lessons : [],
    closingReflection: typeof s.closingReflection === 'string' ? s.closingReflection : '',
    generatedWithPrivateCount:
      typeof s.generatedWithPrivateCount === 'number' ? s.generatedWithPrivateCount : 0,
    usedItemIds: Array.isArray(s.usedItemIds) ? s.usedItemIds : [],
    strippedForPrivacyCount:
      typeof s.strippedForPrivacyCount === 'number' ? s.strippedForPrivacyCount : 0,
  };
}

function loadInitialState(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_STATE;
    return {
      ...DEFAULT_STATE,
      datasetName: typeof parsed.datasetName === 'string' ? parsed.datasetName : '',
      items: Array.isArray(parsed.items)
        ? parsed.items.filter(
            (i): i is SourceItem =>
              Boolean(i && typeof i === 'object' && typeof i.id === 'string' && typeof i.rawContent === 'string')
          )
        : [],
      excludePrivateFromAnalysis: parsed.excludePrivateFromAnalysis !== false,
      analysis: normalizeAnalysis(parsed.analysis),
      chatMessages: Array.isArray(parsed.chatMessages)
        ? parsed.chatMessages.filter((m): m is ChatMessage => Boolean(m && typeof m === 'object' && typeof m.id === 'string'))
        : [],
      plan: normalizePlan(parsed.plan),
      story: normalizeStory(parsed.story),
      challenges: Array.isArray(parsed.challenges) ? parsed.challenges : [],
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      dirtyInsights: Boolean(parsed.dirtyInsights),
      dirtyPlan: Boolean(parsed.dirtyPlan),
      dirtyStory: Boolean(parsed.dirtyStory),
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export default function App() {
  const [state, setState] = useState<WorkspaceState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('sources');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [selectedSourceItem, setSelectedSourceItem] = useState<SourceItem | null>(null);

  // Loading & per-workflow error states (all with Retry)
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [isRegeneratingPlan, setIsRegeneratingPlan] = useState(false);
  const [isRegeneratingStory, setIsRegeneratingStory] = useState(false);

  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [storyError, setStoryError] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<{ message: string; retryLabel?: string; onRetry?: () => void } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Challenge modal state
  const [challengeTarget, setChallengeTarget] = useState<ChallengeTarget | null>(null);
  const [isSubmittingChallenge, setIsSubmittingChallenge] = useState(false);
  const [challengeError, setChallengeError] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const stateRef = useRef<WorkspaceState>(state);
  stateRef.current = state;

  // Cleanup toast timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Catch unhandled JS runtime errors & promise rejections and surface them cleanly
  useEffect(() => {
    const handleWindowError = (event: ErrorEvent) => {
      if (event.message && /ResizeObserver loop/i.test(event.message)) return;
      setGlobalError({
        message: event.message || 'An unexpected client error occurred.',
      });
    };
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const msg =
        reason instanceof Error
          ? reason.message
          : typeof reason === 'string'
          ? reason
          : 'An unexpected background error occurred.';
      setGlobalError({ message: msg });
    };
    window.addEventListener('error', handleWindowError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => {
      window.removeEventListener('error', handleWindowError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  // Sync Tailwind v4 dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  // Persist workspace state to localStorage (debounced to avoid blocking main thread)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Storage quota full or blocked; keep running in memory
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Keep selected source drawer synced with live privacy toggles
  const activeDrawerItem = useMemo(() => {
    if (!selectedSourceItem) return null;
    return state.items.find((i) => i.id === selectedSourceItem.id) || null;
  }, [selectedSourceItem, state.items]);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast((curr) => (curr === msg ? null : curr));
    }, 3800);
  }, []);

  const handleCloseMobileSidebar = useCallback(() => setMobileSidebarOpen(false), []);
  const handleCloseDrawer = useCallback(() => setSelectedSourceItem(null), []);
  const handleCloseChallengeModal = useCallback(() => {
    setChallengeTarget(null);
    setChallengeError(null);
  }, []);

  const allInsights: InsightItem[] = useMemo(() => {
    if (!state.analysis) return [];
    return [
      ...(state.analysis.patterns || []),
      ...(state.analysis.turningPoints || []),
      ...(state.analysis.blindSpots || []),
    ];
  }, [state.analysis]);

  // Handlers: Source ingestion & privacy
  const handleAddItems = (newItems: SourceItem[], label?: string) => {
    setGlobalError(null);
    setAnalyzeError(null);
    setState((prev) => ({
      ...prev,
      datasetName: label || prev.datasetName || 'Uploaded Year Records',
      items: [...prev.items, ...newItems],
      dirtyInsights: Boolean(prev.analysis),
      dirtyPlan: Boolean(prev.plan),
      dirtyStory: Boolean(prev.story),
    }));
  };

  const handleLoadDemo = (type: 'personal' | 'startup') => {
    setGlobalError(null);
    setAnalyzeError(null);
    setPlanError(null);
    setStoryError(null);
    const items = type === 'personal' ? PERSONAL_DEMO_ITEMS : STARTUP_DEMO_ITEMS;
    const name = type === 'personal' ? PERSONAL_DEMO_NAME : STARTUP_DEMO_NAME;
    setState((prev) => ({
      ...prev,
      datasetName: name,
      items: items.map((i) => ({ ...i })),
      analysis: null,
      chatMessages: [],
      plan: null,
      story: null,
      challenges: [],
      dirtyInsights: false,
      dirtyPlan: false,
      dirtyStory: false,
    }));
    setSelectedSourceItem(null);
    showToast(`Loaded ${items.length} sample entries (${type === 'personal' ? 'Personal Year' : 'Startup Team'}). Click "Analyze Year" to run Gemini.`);
  };

  const handleToggleItemPrivacy = useCallback((id: string) => {
    const existing = stateRef.current.items.find((i) => i.id === id);
    if (!existing) return;
    const nextIsPrivate = !existing.isPrivate;

    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, isPrivate: nextIsPrivate } : item
      ),
      dirtyInsights: Boolean(prev.analysis),
      dirtyPlan: Boolean(prev.plan),
      dirtyStory: Boolean(prev.story),
    }));

    showToast(
      nextIsPrivate
        ? 'Marked private — immediately redacted across Sidebar, Insights, Q&A, Plan, and Story.'
        : 'Marked shareable — eligible for Story and analysis.'
    );
  }, [showToast]);

  const handleRemoveItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.id !== id),
      dirtyInsights: Boolean(prev.analysis),
      dirtyPlan: Boolean(prev.plan),
      dirtyStory: Boolean(prev.story),
    }));
    if (selectedSourceItem?.id === id) setSelectedSourceItem(null);
  };

  const handleClearAll = () => {
    setSelectedSourceItem(null);
    setGlobalError(null);
    setAnalyzeError(null);
    setPlanError(null);
    setStoryError(null);
    setState((prev) => ({
      ...DEFAULT_STATE,
      theme: prev.theme,
    }));
    setActiveTab('sources');
  };

  const handleToggleExcludePrivateFromAnalysis = () => {
    setState((prev) => ({
      ...prev,
      excludePrivateFromAnalysis: !prev.excludePrivateFromAnalysis,
      dirtyInsights: Boolean(prev.analysis),
      dirtyPlan: Boolean(prev.plan),
    }));
  };

  const handleOpenSourceItemById = (itemId: string) => {
    const found = state.items.find((i) => i.id === itemId);
    if (found) {
      setSelectedSourceItem(found);
    } else {
      showToast('That source entry is no longer in your library.');
    }
  };

  // Handler: Full Gemini Year Analysis
  const handleAnalyze = async () => {
    if (state.items.length === 0 || isAnalyzing) return;
    setGlobalError(null);
    setAnalyzeError(null);
    setPlanError(null);
    setStoryError(null);
    setIsAnalyzing(true);
    setActiveTab('insights');

    try {
      const result = await runYearAnalysis({
        items: state.items,
        excludePrivateFromAnalysis: state.excludePrivateFromAnalysis,
        datasetLabel: state.datasetName || 'Year-in-Review Sources',
      });

      setState((prev) => ({
        ...prev,
        analysis: normalizeAnalysis(result.analysis),
        plan: normalizePlan(result.nextYearPlan),
        story: normalizeStory(result.shareableStory),
        dirtyInsights: false,
        dirtyPlan: false,
        dirtyStory: false,
      }));
      showToast('Analysis complete — Insights, Next-Year Plan, and Privacy-Safe Story are ready.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Analysis failed. Please try again.';
      setAnalyzeError(msg);
      setPlanError(msg);
      setStoryError(msg);
      setGlobalError({
        message: msg,
        retryLabel: 'Retry Analysis',
        onRetry: () => void handleAnalyzeRef.current(),
      });
    } finally {
      setIsAnalyzing(false);
    }
  };
  const handleAnalyzeRef = useRef(handleAnalyze);
  handleAnalyzeRef.current = handleAnalyze;

  // Handler: Interactive Q&A (supports inline Retry without duplicating user prompt)
  const handleSendChat = async (question: string, isRetry = false) => {
    if (isSendingChat) return;
    setGlobalError(null);

    let nextHistory: ChatMessage[];
    const currentMessages = stateRef.current.chatMessages;
    if (isRetry) {
      // Drop the trailing error bubble before retrying
      nextHistory = currentMessages.filter((m) => !(m.isError && m.retryQuestion === question));
      setState((prev) => ({
        ...prev,
        chatMessages: prev.chatMessages.filter((m) => !(m.isError && m.retryQuestion === question)),
      }));
    } else {
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: question,
        timestamp: new Date().toISOString(),
      };
      nextHistory = [...currentMessages, userMsg];
      setState((prev) => ({ ...prev, chatMessages: [...prev.chatMessages, userMsg] }));
    }

    setIsSendingChat(true);

    try {
      const reply = await askYearAnalyst({
        question,
        messages: nextHistory,
        items: stateRef.current.items,
        insights: allInsights,
        challenges: stateRef.current.challenges,
        excludePrivateFromAnalysis: stateRef.current.excludePrivateFromAnalysis,
      });

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: reply.answer,
        timestamp: new Date().toISOString(),
        evidenceStrength: reply.evidenceStrength,
        limitationNote: reply.limitationNote,
        citations: reply.citations,
        relatedInsightIds: reply.relatedInsightIds,
        targetTitle: reply.targetTitle || 'Analyst Response',
        revisionHistory: [],
        revisedAfterChallenge: false,
      };

      setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, assistantMsg],
      }));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to answer question.';
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: msg,
        timestamp: new Date().toISOString(),
        isError: true,
        retryQuestion: question,
      };
      setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, errMsg],
      }));
    } finally {
      setIsSendingChat(false);
    }
  };

  // Handler: Submit Challenge on an Insight or Q&A Answer
  // Updates: (1) Card, (2) Q&A context, (3) Next-Year Plan, (4) Story (strictly privacy-safe!)
  const handleSubmitChallenge = async (userChallenge: string): Promise<boolean> => {
    if (!challengeTarget) return false;
    setChallengeError(null);
    setIsSubmittingChallenge(true);

    try {
      const revised = await submitInsightChallenge({
        targetType: challengeTarget.type,
        targetTitle: challengeTarget.title,
        currentClaim: challengeTarget.claim,
        currentWhy: challengeTarget.whyItMatters,
        userChallenge,
        items: state.items,
        excludePrivateFromAnalysis: state.excludePrivateFromAnalysis,
      });

      const activeSources = state.excludePrivateFromAnalysis
        ? state.items.filter((i) => !i.isPrivate)
        : state.items;

      const verified = evaluateCitationsAndStrength(
        revised.citations,
        revised.evidenceStrength,
        revised.limitationNote,
        activeSources
      );

      const citedItemIds = verified.citations.map((c) => c.itemId);

      const revEntry: RevisionEntry = {
        id: `rev-${Date.now()}`,
        timestamp: new Date().toISOString(),
        userChallenge,
        previousClaim: challengeTarget.claim,
        updatedClaim: revised.updatedClaim,
        revisionSummary: revised.revisionSummary,
      };

      const challengeRec: ChallengeRecord = {
        id: `chal-${Date.now()}`,
        timestamp: revEntry.timestamp,
        targetType: challengeTarget.type,
        targetId: challengeTarget.id,
        targetTitle: challengeTarget.title,
        userChallenge,
        previousClaim: challengeTarget.claim,
        updatedClaim: revised.updatedClaim,
        revisionSummary: revised.revisionSummary,
        sourceItemIds: citedItemIds,
      };

      setState((prev) => {
        let nextAnalysis: AnalysisResult | null = prev.analysis;
        let nextChat = prev.chatMessages;
        let nextPlan: NextYearPlan | null = prev.plan;
        let nextStory: ShareableStory | null = prev.story;

        const privateItems = prev.items.filter((i) => i.isPrivate);
        const publicItems = prev.items.filter((i) => !i.isPrivate);
        const privateSet = new Set(privateItems.map((i) => i.id));
        const privateSignatures = buildPrivateLeakSignatures(privateItems, publicItems);

        // 1. Update matching Insight card + exact revised flag
        if (challengeTarget.type === 'insight' && prev.analysis) {
          const patchList = (list: InsightItem[]) =>
            list.map((item) =>
              item.id === challengeTarget.id
                ? {
                    ...item,
                    title: revised.updatedTitle,
                    claim: revised.updatedClaim,
                    whyItMatters: revised.updatedWhyItMatters,
                    evidenceStrength: verified.evidenceStrength,
                    limitationNote: verified.limitationNote,
                    citations: verified.citations.length > 0 ? verified.citations : item.citations,
                    revisionHistory: [revEntry, ...item.revisionHistory],
                    revisedAfterChallenge: true,
                  }
                : item
            );

          const patterns = patchList(prev.analysis.patterns);
          const turningPoints = patchList(prev.analysis.turningPoints);
          const blindSpots = patchList(prev.analysis.blindSpots);
          const thinEvidenceCount = [...patterns, ...turningPoints, ...blindSpots].filter(
            (i) => i.evidenceStrength === 'thin'
          ).length;

          nextAnalysis = {
            ...prev.analysis,
            patterns,
            turningPoints,
            blindSpots,
            summary: {
              ...prev.analysis.summary,
              thinEvidenceCount,
            },
          };
        }

        // 2. Update matching Q&A reply + always keep challenges array synced for future Q&A turns
        if (challengeTarget.type === 'chat') {
          nextChat = prev.chatMessages.map((msg) =>
            msg.id === challengeTarget.id
              ? {
                  ...msg,
                  targetTitle: revised.updatedTitle,
                  content: revised.updatedClaim,
                  evidenceStrength: verified.evidenceStrength,
                  limitationNote: verified.limitationNote,
                  citations: verified.citations.length > 0 ? verified.citations : msg.citations,
                  revisionHistory: [revEntry, ...(msg.revisionHistory || [])],
                  revisedAfterChallenge: true,
                }
              : msg
          );
        }

        // 3. Propagate into Next-Year Plan (update matching linked goal OR add revised goal)
        if (prev.plan) {
          let updatedExisting = false;
          const adj = revised.suggestedPlanAdjustment;
          const safeLinkedIds = citedItemIds.filter((id) => !privateSet.has(id));

          const patchGoalList = (goals: PlanGoal[]) =>
            goals.map((g) => {
              if (g.linkedInsightIds && g.linkedInsightIds.includes(challengeTarget.id)) {
                updatedExisting = true;
                return {
                  ...g,
                  title: adj?.title || g.title,
                  detail: adj ? `${adj.detail} (${adj.reason})` : revised.updatedClaim,
                  metricOrSignal: adj?.metricOrSignal || g.metricOrSignal,
                  linkedItemIds: safeLinkedIds.length > 0 ? safeLinkedIds : g.linkedItemIds,
                  updatedFromChallenge: true,
                };
              }
              return g;
            });

          nextPlan = {
            ...prev.plan,
            keepDoing: patchGoalList(prev.plan.keepDoing),
            stopReduce: patchGoalList(prev.plan.stopReduce),
            startExperiment: patchGoalList(prev.plan.startExperiment),
            quarters: prev.plan.quarters.map((q) => ({
              ...q,
              goals: patchGoalList(q.goals),
            })),
          };

          if (!updatedExisting && adj) {
            const newGoal: PlanGoal = {
              id: `chal-goal-${Date.now()}`,
              title: adj.title,
              detail: `${adj.detail} (${adj.reason})`,
              metricOrSignal: adj.metricOrSignal,
              linkedInsightIds: [challengeTarget.id],
              linkedItemIds: safeLinkedIds,
              updatedFromChallenge: true,
            };

            if (adj.bucket === 'keepDoing' || adj.bucket === 'stopReduce' || adj.bucket === 'startExperiment') {
              nextPlan = { ...nextPlan, [adj.bucket]: [newGoal, ...nextPlan[adj.bucket]] };
            } else {
              nextPlan = {
                ...nextPlan,
                quarters: nextPlan.quarters.map((q) =>
                  q.quarter === adj.bucket ? { ...q, goals: [newGoal, ...q.goals] } : q
                ),
              };
            }
          }
        }

        // 4. Propagate directly into Shareable Story (strictly blocked if touching ANY private source/phrase!)
        const storyUpdate = revised.storyUpdate;
        const combinedStoryText = storyUpdate
          ? `${storyUpdate.headline} ${storyUpdate.summary} ${storyUpdate.lessonHeadline} ${storyUpdate.lessonBody}`
          : `${revised.updatedTitle} ${revised.updatedClaim}`;
        const touchesPrivate =
          citedItemIds.some((id) => privateSet.has(id)) ||
          textLeaksPrivateInfo(combinedStoryText, privateSignatures);

        if (prev.story && !touchesPrivate) {
          const safeSourceIds = citedItemIds.filter((id) => !privateSet.has(id));
          const highlightHeadline = storyUpdate?.headline || revised.updatedTitle;
          const highlightSummary = storyUpdate?.summary || revised.updatedClaim;

          const newHighlight = {
            title: highlightHeadline,
            summary: highlightSummary,
            dateLabel: 'Updated after challenge',
            sourceItemIds: safeSourceIds,
            revisedAfterChallenge: true,
          };

          // Replace by matching title OR overlapping source IDs, otherwise prepend
          const matchIdx = prev.story.highlights.findIndex(
            (h) => h.title.toLowerCase() === challengeTarget.title.toLowerCase()
          );

          const updatedHighlights =
            matchIdx >= 0
              ? prev.story.highlights.map((h, i) => (i === matchIdx ? newHighlight : h))
              : [newHighlight, ...prev.story.highlights];

          const updatedLessons = storyUpdate?.lessonHeadline
            ? [
                {
                  headline: storyUpdate.lessonHeadline,
                  body: storyUpdate.lessonBody,
                  sourceItemIds: safeSourceIds,
                  revisedAfterChallenge: true,
                },
                ...prev.story.lessons.slice(0, 2),
              ]
            : prev.story.lessons;

          nextStory = {
            ...prev.story,
            highlights: updatedHighlights,
            lessons: updatedLessons,
          };
        }

        return {
          ...prev,
          analysis: nextAnalysis,
          chatMessages: nextChat,
          plan: nextPlan,
          story: nextStory,
          challenges: [...prev.challenges, challengeRec],
          dirtyPlan: false,
          dirtyStory: touchesPrivate ? Boolean(prev.story) : false,
        };
      });

      setChallengeTarget(null);
      showToast('Revised after your challenge — Card, Q&A context, Next-Year Plan, and Story updated.');
      return true;
    } catch (error) {
      setChallengeError(error instanceof Error ? error.message : 'Failed to re-evaluate conclusion.');
      return false;
    } finally {
      setIsSubmittingChallenge(false);
    }
  };

  // Handler: Regenerate Next-Year Plan
  const handleRegeneratePlan = async () => {
    if (isRegeneratingPlan || state.items.length === 0) return;
    setGlobalError(null);
    setPlanError(null);
    setIsRegeneratingPlan(true);

    try {
      const result = await regenerateNextYearPlan({
        items: state.items,
        insights: allInsights,
        challenges: state.challenges,
        excludePrivateFromAnalysis: state.excludePrivateFromAnalysis,
      });
      setState((prev) => ({
        ...prev,
        plan: normalizePlan(result.nextYearPlan),
        dirtyPlan: false,
      }));
      showToast('Next-Year Plan refreshed from your latest evidence and challenges.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not regenerate plan.';
      setPlanError(msg);
      setGlobalError({
        message: msg,
        retryLabel: 'Retry Plan',
        onRetry: () => void handleRegeneratePlanRef.current(),
      });
    } finally {
      setIsRegeneratingPlan(false);
    }
  };
  const handleRegeneratePlanRef = useRef(handleRegeneratePlan);
  handleRegeneratePlanRef.current = handleRegeneratePlan;

  // Handler: Regenerate Privacy-Safe Shareable Story (filters out private entries BEFORE fetch!)
  const handleRegenerateStory = async () => {
    if (isRegeneratingStory) return;
    setGlobalError(null);
    setStoryError(null);
    setIsRegeneratingStory(true);

    const privateItems = state.items.filter((i) => i.isPrivate);
    const shareableItems = state.items.filter((i) => !i.isPrivate);
    const privateIds = new Set(privateItems.map((i) => i.id));
    const safeInsights = allInsights.filter(
      (ins) => !ins.citations.some((c) => privateIds.has(c.itemId))
    );
    const safeChallenges = state.challenges.filter(
      (c) => !(c.sourceItemIds || []).some((id) => privateIds.has(id))
    );

    try {
      const result = await regenerateShareableStory({
        items: shareableItems,
        excludedPrivateCount: privateItems.length,
        datasetLabel: state.datasetName || 'Year in Review',
        safeInsights,
        challenges: safeChallenges,
      });
      setState((prev) => ({
        ...prev,
        story: normalizeStory(result.shareableStory),
        dirtyStory: false,
      }));
      showToast('Shareable Story rewritten strictly from non-private entries.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not rewrite story.';
      setStoryError(msg);
      setGlobalError({
        message: msg,
        retryLabel: 'Retry Story',
        onRetry: () => void handleRegenerateStoryRef.current(),
      });
    } finally {
      setIsRegeneratingStory(false);
    }
  };
  const handleRegenerateStoryRef = useRef(handleRegenerateStory);
  handleRegenerateStoryRef.current = handleRegenerateStory;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 transition-colors">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={state.theme}
        onToggleTheme={() =>
          setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
        }
        onAnalyze={() => void handleAnalyze()}
        isAnalyzing={isAnalyzing}
        canAnalyze={state.items.length > 0}
        hasAnalysis={Boolean(state.analysis)}
        dirtyInsights={state.dirtyInsights}
        onToggleSidebar={() => setMobileSidebarOpen((v) => !v)}
      />

      <div className="flex-1 flex min-w-0">
        <SourcesSidebar
          items={state.items}
          excludePrivateFromAnalysis={state.excludePrivateFromAnalysis}
          onToggleExcludePrivateFromAnalysis={handleToggleExcludePrivateFromAnalysis}
          onToggleItemPrivacy={handleToggleItemPrivacy}
          onRemoveItem={handleRemoveItem}
          onClearAll={handleClearAll}
          selectedItemId={activeDrawerItem?.id || null}
          onSelectItem={setSelectedSourceItem}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={handleCloseMobileSidebar}
        />

        <main className="flex-1 min-w-0">
          {/* Global error banner with Retry */}
          {globalError && (
            <div className="no-print max-w-5xl mx-auto px-4 sm:px-8 pt-6">
              <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 flex-1 min-w-[200px]">
                  <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="text-sm text-rose-900 dark:text-rose-200">
                    {globalError.message}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {globalError.onRetry && (
                    <button
                      type="button"
                      onClick={globalError.onRetry}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{globalError.retryLabel || 'Retry'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setGlobalError(null)}
                    className="p-1 text-rose-500 hover:text-rose-800 dark:hover:text-rose-200"
                    aria-label="Dismiss error"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div key={activeTab} className="animate-tab-enter">
            {activeTab === 'sources' && (
              <IngestionView
                items={state.items}
                datasetName={state.datasetName}
                onAddItems={handleAddItems}
                onLoadDemo={handleLoadDemo}
                onToggleItemPrivacy={handleToggleItemPrivacy}
                onRemoveItem={handleRemoveItem}
                onAnalyze={() => void handleAnalyze()}
                isAnalyzing={isAnalyzing}
                onSelectItem={setSelectedSourceItem}
              />
            )}

            {activeTab === 'insights' && (
              <InsightsView
                analysis={state.analysis}
                items={state.items}
                isAnalyzing={isAnalyzing}
                analyzeError={analyzeError}
                dirtyInsights={state.dirtyInsights}
                onAnalyze={() => void handleAnalyze()}
                onGoToSources={() => setActiveTab('sources')}
                onChallengeInsight={(insight) => {
                  setChallengeError(null);
                  setChallengeTarget({
                    type: 'insight',
                    id: insight.id,
                    title: insight.title,
                    claim: insight.claim,
                    whyItMatters: insight.whyItMatters,
                  });
                }}
                onOpenSourceItem={handleOpenSourceItemById}
              />
            )}

            {activeTab === 'chat' && (
              <ChatView
                messages={state.chatMessages}
                items={state.items}
                isSending={isSendingChat}
                onSend={(q, isRetry) => void handleSendChat(q, isRetry)}
                onChallengeMessage={(msg) => {
                  setChallengeError(null);
                  setChallengeTarget({
                    type: 'chat',
                    id: msg.id,
                    title: msg.targetTitle || 'Analyst Answer',
                    claim: msg.content,
                    whyItMatters: msg.limitationNote || '',
                  });
                }}
                onOpenSourceItem={handleOpenSourceItemById}
                onGoToSources={() => setActiveTab('sources')}
              />
            )}

            {activeTab === 'plan' && (
              <PlanView
                plan={state.plan}
                items={state.items}
                dirtyPlan={state.dirtyPlan}
                isAnalyzing={isAnalyzing}
                isRegenerating={isRegeneratingPlan}
                planError={planError}
                onRegeneratePlan={() => void handleRegeneratePlan()}
                onUpdatePlan={(nextPlan) => setState((prev) => ({ ...prev, plan: nextPlan }))}
                onAnalyze={() => void handleAnalyze()}
                onGoToSources={() => setActiveTab('sources')}
              />
            )}

            {activeTab === 'story' && (
              <StoryView
                story={state.story}
                analysis={state.analysis}
                plan={state.plan}
                items={state.items}
                dirtyStory={state.dirtyStory}
                isAnalyzing={isAnalyzing}
                isRegenerating={isRegeneratingStory}
                storyError={storyError}
                onRegenerateStory={() => void handleRegenerateStory()}
                onAnalyze={() => void handleAnalyze()}
                onGoToSources={() => setActiveTab('sources')}
              />
            )}
          </div>
        </main>
      </div>

      {/* Modals & Drawers */}
      <ChallengeModal
        target={challengeTarget}
        isSubmitting={isSubmittingChallenge}
        error={challengeError}
        onClose={handleCloseChallengeModal}
        onSubmit={(text) => handleSubmitChallenge(text)}
      />

      <SourceDetailDrawer
        item={activeDrawerItem}
        onClose={handleCloseDrawer}
        onTogglePrivacy={handleToggleItemPrivacy}
      />

      {/* Lightweight toast notification */}
      {toast && (
        <div className="no-print fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg flex items-center gap-3">
          <span className="leading-snug">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-70 hover:opacity-100 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
