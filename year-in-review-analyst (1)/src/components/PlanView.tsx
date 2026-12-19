import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Edit3,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { NextYearPlan, PlanGoal, SourceItem } from '../types';
import { buildPrivateLeakSignatures, textLeaksPrivateInfo } from '../utils/verification';
import { EmptyStateIllustration } from './EmptyStateIllustration';

interface PlanViewProps {
  plan: NextYearPlan | null;
  items: SourceItem[];
  dirtyPlan: boolean;
  isAnalyzing: boolean;
  isRegenerating: boolean;
  planError: string | null;
  onRegeneratePlan: () => void;
  onUpdatePlan: (nextPlan: NextYearPlan) => void;
  onAnalyze: () => void;
  onGoToSources: () => void;
}

type BucketKey = 'keepDoing' | 'stopReduce' | 'startExperiment';

const BUCKET_META: { key: BucketKey; title: string; subtitle: string }[] = [
  {
    key: 'keepDoing',
    title: 'Keep Doing',
    subtitle: 'Habits and decisions already paying off in your records.',
  },
  {
    key: 'stopReduce',
    title: 'Stop / Reduce',
    subtitle: 'Recurring drains, low-leverage work, or noisy defaults to cut.',
  },
  {
    key: 'startExperiment',
    title: 'Start / Experiment',
    subtitle: 'Small, realistic bets to test based on observed blind spots.',
  },
];

const GoalRow: React.FC<{
  goal: PlanGoal;
  privateIds: Set<string>;
  privateSignatures: string[];
  onSave: (updated: PlanGoal) => void;
  onDelete: () => void;
  onToggleComplete: () => void;
}> = ({ goal, privateIds, privateSignatures, onSave, onDelete, onToggleComplete }) => {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(goal.title);
  const [detail, setDetail] = useState(goal.detail);
  const [metric, setMetric] = useState(goal.metricOrSignal);

  useEffect(() => {
    if (!editing) {
      setTitle(goal.title);
      setDetail(goal.detail);
      setMetric(goal.metricOrSignal);
    }
  }, [editing, goal.title, goal.detail, goal.metricOrSignal]);

  const touchesPrivate =
    (goal.linkedItemIds || []).some((id) => privateIds.has(id)) ||
    textLeaksPrivateInfo(`${goal.title} ${goal.detail} ${goal.metricOrSignal}`, privateSignatures);

  const commitSave = () => {
    if (!title.trim()) return;
    onSave({
      ...goal,
      title: title.trim(),
      detail: detail.trim(),
      metricOrSignal: metric.trim(),
    });
    setEditing(false);
  };

  if (touchesPrivate && !editing) {
    return (
      <div className="py-4 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-300">
            <Lock className="w-3.5 h-3.5" />
            <span>Redacted · Linked to a Private entry</span>
          </div>
          <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 select-none">
            ██████████ ██████████████
          </p>
        </div>
        <button
          type="button"
          onClick={onDelete}
          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
          aria-label="Remove redacted goal"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  if (editing) {
    return (
      <div className="p-4 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2.5">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-1.5 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          placeholder="Goal title"
        />
        <textarea
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          rows={2}
          className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
          placeholder="Specific action or guardrail"
        />
        <input
          type="text"
          value={metric}
          onChange={(e) => setMetric(e.target.value)}
          className="w-full px-3 py-1.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          placeholder="Signal of progress"
        />
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setTitle(goal.title);
              setDetail(goal.detail);
              setMetric(goal.metricOrSignal);
              setEditing(false);
            }}
            className="px-3 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={commitSave}
            className="px-3 py-1 text-xs font-medium rounded-md bg-indigo-600 text-white hover:bg-indigo-700"
          >
            Save
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="py-4 flex items-start gap-3 group">
      <button
        type="button"
        onClick={onToggleComplete}
        aria-label={goal.completed ? 'Mark incomplete' : 'Mark complete'}
        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
          goal.completed
            ? 'bg-emerald-600 border-emerald-600 text-white'
            : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500'
        }`}
      >
        {goal.completed && <Check className="w-3 h-3" />}
      </button>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p
            className={`text-sm font-medium ${
              goal.completed
                ? 'line-through text-slate-400 dark:text-slate-500'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {goal.title}
          </p>
          {goal.updatedFromChallenge && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
              <CheckCircle2 className="w-3 h-3" />
              Revised after your challenge
            </span>
          )}
        </div>

        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {goal.detail}
        </p>

        {goal.metricOrSignal && (
          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Signal: {goal.metricOrSignal}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Edit goal"
          title="Edit goal"
        >
          <Edit3 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Remove goal"
          title="Remove goal"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const PlanView: React.FC<PlanViewProps> = ({
  plan,
  items,
  dirtyPlan,
  isAnalyzing,
  isRegenerating,
  planError,
  onRegeneratePlan,
  onUpdatePlan,
  onAnalyze,
  onGoToSources,
}) => {
  const [addingTarget, setAddingTarget] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDetail, setNewDetail] = useState('');

  const privateItems = useMemo(() => items.filter((i) => i.isPrivate), [items]);
  const publicItems = useMemo(() => items.filter((i) => !i.isPrivate), [items]);
  const privateIds = useMemo(() => new Set(privateItems.map((i) => i.id)), [privateItems]);
  const privateSignatures = useMemo(
    () => buildPrivateLeakSignatures(privateItems, publicItems),
    [privateItems, publicItems]
  );

  if (isAnalyzing || isRegenerating) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10 space-y-8" aria-busy="true">
        <div className="space-y-2">
          <div className="h-8 w-1/3 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 animate-pulse">
              <div className="h-5 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-5">
        <EmptyStateIllustration variant="plan" />
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 font-serif">
          No Next-Year Plan generated yet
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Analyze your uploaded sources first to translate patterns, turning points, and blind spots into an editable Keep / Stop / Start and Q1–Q4 plan.
        </p>
        {planError && (
          <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-left space-y-2.5">
            <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{planError}</p>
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
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
        >
          <span>{items.length === 0 ? 'Go to Sources' : 'Analyze Year'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const updateBucket = (bucket: BucketKey, updater: (list: PlanGoal[]) => PlanGoal[]) => {
    onUpdatePlan({
      ...plan,
      [bucket]: updater(plan[bucket]),
    });
  };

  const updateQuarter = (q: 'Q1' | 'Q2' | 'Q3' | 'Q4', updater: (list: PlanGoal[]) => PlanGoal[]) => {
    onUpdatePlan({
      ...plan,
      quarters: plan.quarters.map((quarter) =>
        quarter.quarter === q ? { ...quarter, goals: updater(quarter.goals) } : quarter
      ),
    });
  };

  const handleAddGoal = (target: string) => {
    if (!newTitle.trim()) return;
    const goal: PlanGoal = {
      id: `custom-${Date.now()}`,
      title: newTitle.trim(),
      detail: newDetail.trim() || 'Added manually to your next-year plan.',
      metricOrSignal: 'Self-tracked review',
      linkedInsightIds: [],
      linkedItemIds: [],
      completed: false,
    };

    if (target === 'keepDoing' || target === 'stopReduce' || target === 'startExperiment') {
      updateBucket(target, (list) => [...list, goal]);
    } else if (target === 'Q1' || target === 'Q2' || target === 'Q3' || target === 'Q4') {
      updateQuarter(target, (list) => [...list, goal]);
    }
    setNewTitle('');
    setNewDetail('');
    setAddingTarget(null);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 font-serif">
            {plan.yearLabel || 'Realistic Next-Year Plan'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Click edit or delete on any goal to tailor this plan directly. Changes stay synced across your session.
          </p>
        </div>

        <button
          type="button"
          onClick={onRegeneratePlan}
          disabled={isRegenerating}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-600 disabled:opacity-50 transition-colors whitespace-nowrap"
        >
          {isRegenerating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          <span>{dirtyPlan ? 'Sync Plan with Changes' : 'Regenerate Plan'}</span>
        </button>
      </div>

      {planError && (
        <div className="px-4 py-3 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{planError}</p>
          <button
            type="button"
            onClick={onRegeneratePlan}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-rose-600 text-white hover:bg-rose-700 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {dirtyPlan && (
        <div className="px-4 py-3 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          Privacy exclusions or insight challenges were updated. Refresh the plan to reflect every change.
        </div>
      )}

      {/* Keep / Stop / Start 3-column grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {BUCKET_META.map(({ key, title, subtitle }) => {
          const list = plan[key] || [];
          return (
            <div
              key={key}
              className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddingTarget(addingTarget === key ? null : key)}
                  className="p-1.5 rounded-md text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  aria-label={`Add goal to ${title}`}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
                {list.map((goal) => (
                  <GoalRow
                    key={goal.id}
                    goal={goal}
                    privateIds={privateIds}
                    privateSignatures={privateSignatures}
                    onSave={(updated) =>
                      updateBucket(key, (arr) => arr.map((g) => (g.id === goal.id ? updated : g)))
                    }
                    onDelete={() => updateBucket(key, (arr) => arr.filter((g) => g.id !== goal.id))}
                    onToggleComplete={() =>
                      updateBucket(key, (arr) =>
                        arr.map((g) => (g.id === goal.id ? { ...g, completed: !g.completed } : g))
                      )
                    }
                  />
                ))}
              </div>

              {addingTarget === key && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="New goal title"
                    className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    autoFocus
                  />
                  <input
                    type="text"
                    value={newDetail}
                    onChange={(e) => setNewDetail(e.target.value)}
                    placeholder="Short detail (optional)"
                    className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingTarget(null)}
                      className="text-xs px-2.5 py-1 text-slate-500"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddGoal(key)}
                      className="text-xs px-3 py-1 rounded-md bg-indigo-600 text-white hover:bg-indigo-700"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Quarterly Milestones Q1-Q4 */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 font-serif">
          Quarterly Milestones (Q1–Q4)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {(plan.quarters || []).map((quarter) => (
            <div
              key={quarter.quarter}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col"
            >
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono font-medium text-indigo-600 dark:text-indigo-400">
                    {quarter.quarter}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {quarter.focus}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setAddingTarget(addingTarget === quarter.quarter ? null : quarter.quarter)
                  }
                  className="p-1.5 rounded-md text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label={`Add milestone to ${quarter.quarter}`}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800/80">
                {quarter.goals.map((goal) => (
                  <GoalRow
                    key={goal.id}
                    goal={goal}
                    privateIds={privateIds}
                    privateSignatures={privateSignatures}
                    onSave={(updated) =>
                      updateQuarter(quarter.quarter, (arr) =>
                        arr.map((g) => (g.id === goal.id ? updated : g))
                      )
                    }
                    onDelete={() =>
                      updateQuarter(quarter.quarter, (arr) => arr.filter((g) => g.id !== goal.id))
                    }
                    onToggleComplete={() =>
                      updateQuarter(quarter.quarter, (arr) =>
                        arr.map((g) => (g.id === goal.id ? { ...g, completed: !g.completed } : g))
                      )
                    }
                  />
                ))}
              </div>

              {addingTarget === quarter.quarter && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder={`New ${quarter.quarter} milestone`}
                    className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    autoFocus
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingTarget(null)}
                      className="text-xs px-2.5 py-1 text-slate-500"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddGoal(quarter.quarter)}
                      className="text-xs px-3 py-1 rounded-md bg-indigo-600 text-white hover:bg-indigo-700"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
