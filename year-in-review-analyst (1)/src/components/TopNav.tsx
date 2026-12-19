import React from 'react';
import { Moon, PanelLeft, Sun, Loader2 } from 'lucide-react';
import { WorkspaceTab } from '../types';

interface TopNavProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  canAnalyze: boolean;
  hasAnalysis: boolean;
  dirtyInsights: boolean;
  onToggleSidebar: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'sources', label: 'Sources' },
  { id: 'insights', label: 'Insights' },
  { id: 'chat', label: 'Q&A' },
  { id: 'plan', label: 'Next Year' },
  { id: 'story', label: 'Story' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  onAnalyze,
  isAnalyzing,
  canAnalyze,
  hasAnalysis,
  dirtyInsights,
  onToggleSidebar,
}) => {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-sm">
      <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: App Name & one-line tagline */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label="Toggle sources drawer"
          >
            <PanelLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('sources')}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-md px-0.5"
          >
            <span className="block text-base sm:text-lg font-semibold leading-tight tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap font-serif">
              Year-in-Review Analyst
            </span>
            <span className="hidden sm:block text-[11px] leading-tight text-slate-500 dark:text-slate-400 whitespace-nowrap mt-0.5">
              Evidence-backed reflection, privately shared.
            </span>
          </button>
        </div>

        {/* Zone 2: 5 clean single-line navigation tabs */}
        <nav
          role="tablist"
          aria-label="Primary workspace navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7 h-full"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => onSelectTab(item.id)}
                className={`relative h-full inline-flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-sm px-1 ${
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 dark:bg-indigo-400 transition-opacity duration-150" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme switch + primary action */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === 'dark'}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            <span className="hidden xl:inline text-xs font-medium">
              {theme === 'dark' ? 'Light' : 'Dark'}
            </span>
          </button>

          <button
            type="button"
            onClick={onAnalyze}
            disabled={!canAnalyze || isAnalyzing}
            className="inline-flex items-center justify-center gap-2 h-9 px-4 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B1120]"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing...</span>
              </>
            ) : hasAnalysis && dirtyInsights ? (
              <span>Re-analyze</span>
            ) : hasAnalysis ? (
              <span>Refresh Analysis</span>
            ) : (
              <span>Analyze Year</span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        role="tablist"
        aria-label="Mobile workspace navigation"
        className="md:hidden flex items-center gap-1 px-3 py-2 border-t border-slate-200 dark:border-slate-800 overflow-x-auto clean-scroll"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => onSelectTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isActive
                  ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
