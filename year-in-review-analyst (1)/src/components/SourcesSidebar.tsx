import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  FileText,
  Lock,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { SourceItem } from '../types';
import { computeDateRange, redactTextPreview } from '../utils/parser';

interface SourcesSidebarProps {
  items: SourceItem[];
  excludePrivateFromAnalysis: boolean;
  onToggleExcludePrivateFromAnalysis: () => void;
  onToggleItemPrivacy: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  selectedItemId: string | null;
  onSelectItem: (item: SourceItem | null) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

type SidebarFilter = 'all' | 'shareable' | 'private';

export const SourcesSidebar: React.FC<SourcesSidebarProps> = ({
  items,
  excludePrivateFromAnalysis,
  onToggleExcludePrivateFromAnalysis,
  onToggleItemPrivacy,
  onRemoveItem,
  onClearAll,
  selectedItemId,
  onSelectItem,
  mobileOpen,
  onCloseMobile,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<SidebarFilter>('all');

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const privateCount = useMemo(() => items.filter((i) => i.isPrivate).length, [items]);
  const shareableCount = items.length - privateCount;
  const dateRange = useMemo(() => computeDateRange(items), [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'shareable' && item.isPrivate) return false;
      if (filter === 'private' && !item.isPrivate) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q) ||
        (!item.isPrivate && item.rawContent.toLowerCase().includes(q)) ||
        (item.date && item.date.includes(q))
      );
    });
  }, [items, search, filter]);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Header summary */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Source Library
          </h2>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <div className="flex items-center gap-1.5 tabular-nums">
            <span>{items.length} {items.length === 1 ? 'item' : 'items'}</span>
            <span aria-hidden="true">·</span>
            <span>{privateCount} private</span>
          </div>
          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {dateRange}
          </div>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter sources..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
          />
        </div>

        {/* Filter segmented buttons */}
        <div className="flex items-center gap-1 p-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
          {(
            [
              { id: 'all', label: `All (${items.length})` },
              { id: 'shareable', label: `Open (${shareableCount})` },
              { id: 'private', label: `Private (${privateCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`flex-1 py-1 px-1.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap tabular-nums ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Item List */}
      <div className="flex-1 overflow-y-auto clean-scroll divide-y divide-slate-100 dark:divide-slate-800/80">
        {filteredItems.length === 0 ? (
          <div className="p-5 text-center space-y-1.5">
            <FileText className="w-5 h-5 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {items.length === 0
                ? 'No files loaded yet. Upload records or load a demo year.'
                : 'No entries match your filter.'}
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const isSelected = selectedItemId === item.id;
            return (
              <div
                key={item.id}
                className={`p-3.5 transition-colors ${
                  item.isPrivate
                    ? 'redacted-stripe bg-slate-50/90 dark:bg-slate-950/60'
                    : isSelected
                    ? 'bg-indigo-50/60 dark:bg-indigo-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="text-left min-w-0 flex-1 group"
                  >
                    <p
                      className={`text-xs font-semibold truncate ${
                        item.isPrivate
                          ? 'text-slate-500 dark:text-slate-400'
                          : 'text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                      }`}
                    >
                      {item.isPrivate ? 'Redacted private entry' : item.title}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span>{item.date || 'Undated'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.fileType.toUpperCase()}</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded transition-colors shrink-0"
                    aria-label={`Remove ${item.title}`}
                    title="Remove entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Preview or visual redaction */}
                {item.isPrivate ? (
                  <p className="mt-2 text-[11px] font-mono tracking-tight text-slate-400 dark:text-slate-500 select-none truncate">
                    {redactTextPreview(item.preview)}
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                    {item.preview}
                  </p>
                )}

                {/* Private / Exclude toggle control */}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleItemPrivacy(item.id)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                      item.isPrivate
                        ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    {item.isPrivate ? (
                      <>
                        <Lock className="w-3 h-3" />
                        <span>Private · Excluded</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" />
                        <span>Mark Private</span>
                      </>
                    )}
                  </button>

                  <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                    {item.wordCount}w
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Privacy policy control at footer of sidebar */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 space-y-2">
        <label className="flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={excludePrivateFromAnalysis}
            onChange={onToggleExcludePrivateFromAnalysis}
            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
          />
          <span className="text-xs leading-snug text-slate-700 dark:text-slate-300">
            Also exclude private items from AI analysis & Q&A
          </span>
        </label>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <EyeOff className="w-3 h-3 shrink-0" />
          <span>Always stripped from Shareable Story.</span>
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="no-print hidden lg:block w-72 shrink-0 h-[calc(100vh-4rem)] sticky top-16">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-80 max-w-[85vw] h-full shadow-xl z-10">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
