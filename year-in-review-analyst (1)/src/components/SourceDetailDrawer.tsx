import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import { SourceItem } from '../types';

interface SourceDetailDrawerProps {
  item: SourceItem | null;
  onClose: () => void;
  onTogglePrivacy: (id: string) => void;
}

export const SourceDetailDrawer: React.FC<SourceDetailDrawerProps> = ({
  item,
  onClose,
  onTogglePrivacy,
}) => {
  const [revealPrivate, setRevealPrivate] = useState(false);

  useEffect(() => {
    setRevealPrivate(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRevealPrivate(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;
  const lines = (item.rawContent || '').split(/\r?\n/);

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={() => {
          setRevealPrivate(false);
          onClose();
        }}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-xl h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
      >
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {item.isPrivate && !revealPrivate ? 'Redacted private entry' : item.title}
            </h2>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {item.isPrivate && !revealPrivate ? `private-entry.${item.fileType}` : item.fileName} · {item.date || 'Undated'} · {item.wordCount} words
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setRevealPrivate(false);
              onClose();
            }}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close source preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onTogglePrivacy(item.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
              item.isPrivate
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {item.isPrivate ? <Lock className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{item.isPrivate ? 'Private · Excluded from Story' : 'Shareable · Mark Private'}</span>
          </button>

          {item.isPrivate && (
            <button
              type="button"
              onClick={() => setRevealPrivate((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              {revealPrivate ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{revealPrivate ? 'Hide text' : 'Peek locally'}</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto clean-scroll p-5">
          {item.isPrivate && !revealPrivate ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-16">
              <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-700 dark:text-amber-400">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1 max-w-xs">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Redacted for your privacy
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  This entry is excluded from the Shareable Story and masked across your workspace. Click &ldquo;Peek locally&rdquo; above if you need to inspect it.
                </p>
              </div>
            </div>
          ) : (
            <div className="font-mono text-xs leading-relaxed space-y-1">
              {lines.map((line, i) => (
                <div key={i} className="flex gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded px-1">
                  <span className="text-slate-400 dark:text-slate-500 select-none w-7 text-right shrink-0 tabular-nums">
                    L{i + 1}
                  </span>
                  <span className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words flex-1">
                    {line || ' '}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
