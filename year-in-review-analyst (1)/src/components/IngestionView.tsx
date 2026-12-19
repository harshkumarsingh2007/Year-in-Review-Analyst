import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Eye,
  FilePlus2,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Upload,
  Users,
  User,
} from 'lucide-react';
import { SourceItem } from '../types';
import { computeDateRange, parsePastedText, parseUploadedFile, redactTextPreview } from '../utils/parser';

interface IngestionViewProps {
  items: SourceItem[];
  datasetName: string;
  onAddItems: (newItems: SourceItem[], label?: string) => void;
  onLoadDemo: (type: 'personal' | 'startup') => void;
  onToggleItemPrivacy: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  onSelectItem: (item: SourceItem) => void;
}

export const IngestionView: React.FC<IngestionViewProps> = ({
  items,
  datasetName,
  onAddItems,
  onLoadDemo,
  onToggleItemPrivacy,
  onRemoveItem,
  onAnalyze,
  isAnalyzing,
  onSelectItem,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Paste raw text form state
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteDate, setPasteDate] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [pastePrivate, setPastePrivate] = useState(false);

  const privateCount = items.filter((i) => i.isPrivate).length;
  const dateRange = computeDateRange(items);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const parsedBatch: SourceItem[] = [];
    const skipped: string[] = [];

    for (const file of Array.from(fileList)) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!['txt', 'csv', 'md', 'markdown', 'json'].includes(ext)) {
        skipped.push(file.name);
        continue;
      }
      try {
        const text = await file.text();
        const extracted = parseUploadedFile(file.name, text);
        parsedBatch.push(...extracted);
      } catch {
        skipped.push(file.name);
      }
    }

    if (parsedBatch.length > 0) {
      onAddItems(parsedBatch);
      setUploadFeedback(
        `Added ${parsedBatch.length} source ${parsedBatch.length === 1 ? 'entry' : 'entries'}.` +
          (skipped.length > 0 ? ` Skipped unsupported: ${skipped.join(', ')}.` : '')
      );
    } else if (skipped.length > 0) {
      setUploadError(`Unsupported file type (${skipped.join(', ')}). Upload TXT, CSV, MD, or JSON files.`);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const handleAddPaste = (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    const item = parsePastedText(pasteTitle, pasteDate, pasteBody, pastePrivate);
    if (!item) {
      setUploadError('Paste some text before adding an entry.');
      return;
    }
    onAddItems([item]);
    setPasteTitle('');
    setPasteDate('');
    setPasteBody('');
    setPastePrivate(false);
    setUploadFeedback(`Added "${item.title}"${item.isPrivate ? ' (marked Private)' : ''}.`);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-10">
      {/* Header & 1-click Demo Loaders */}
      <section className="space-y-5">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 font-serif text-balance">
            Turn raw logs into an honest year in review.
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Upload notes, calendar CSVs, expense logs, or project retrospectives. Mark sensitive records private to redact them from your shareable story, then generate evidence-cited insights with Gemini.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => onLoadDemo('personal')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 transition-colors whitespace-nowrap"
          >
            <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Load Demo Data (Personal Year)</span>
          </button>

          <button
            type="button"
            onClick={() => onLoadDemo('startup')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 transition-colors whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Load Demo Data (Startup Team)</span>
          </button>

          {items.length > 0 && (
            <button
              type="button"
              onClick={onAnalyze}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing {items.length} entries...</span>
                </>
              ) : (
                <>
                  <span>Analyze Year</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {/* Feedback messages */}
      {uploadFeedback && (
        <div className="px-4 py-3 rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-sm text-emerald-800 dark:text-emerald-300">
          {uploadFeedback}
        </div>
      )}
      {uploadError && (
        <div className="px-4 py-3 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 text-sm text-rose-800 dark:text-rose-300">
          {uploadError}
        </div>
      )}

      {/* Upload & Paste Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Multi-file Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col justify-between p-6 rounded-xl border border-dashed transition-colors ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/30'
              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
          }`}
        >
          <div className="space-y-4">
            <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Upload className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Upload multiple files
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Drop journal notes, calendar exports, activity/expense CSVs, or project logs. Multi-entry Markdown files split automatically by dated headings.
              </p>
            </div>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Supported: TXT · CSV · MD · JSON
            </p>
          </div>

          <div className="pt-6">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".txt,.csv,.md,.markdown,.json"
              className="hidden"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Choose files from computer</span>
            </button>
          </div>
        </div>

        {/* Direct Raw Text Paste */}
        <form
          onSubmit={handleAddPaste}
          className="flex flex-col justify-between p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
        >
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Paste raw text or notes
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder="Entry title"
                className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              <input
                type="date"
                value={pasteDate}
                onChange={(e) => setPasteDate(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 font-mono"
              />
            </div>

            <textarea
              value={pasteBody}
              onChange={(e) => setPasteBody(e.target.value)}
              rows={4}
              placeholder="Paste journal notes, retrospective bullets, calendar stats, or meeting excerpts..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pastePrivate}
                onChange={(e) => setPastePrivate(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Mark as private immediately</span>
            </label>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Entry</span>
            </button>
          </div>
        </form>
      </section>

      {/* Loaded Items Table */}
      {items.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {datasetName || 'Loaded Sources'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {items.length} entries · {dateRange} · {privateCount} private excluded from shareable story
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Entry</th>
                  <th className="py-3 px-3 whitespace-nowrap">Date</th>
                  <th className="py-3 px-3 whitespace-nowrap">Format</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Words</th>
                  <th className="py-3 px-3 whitespace-nowrap">Visibility</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className={`transition-colors ${
                      item.isPrivate
                        ? 'redacted-stripe bg-slate-50/70 dark:bg-slate-950/50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 px-4 max-w-md">
                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className="text-left group block w-full"
                      >
                        <div
                          className={`font-medium truncate ${
                            item.isPrivate
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                          }`}
                        >
                          {item.isPrivate ? 'Redacted private entry' : item.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono">
                          {item.isPrivate ? redactTextPreview(item.preview) : item.preview}
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {item.date || '—'}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {item.entryType}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-600 dark:text-slate-400 text-right tabular-nums">
                      {item.wordCount}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleItemPrivacy(item.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                          item.isPrivate
                            ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        {item.isPrivate ? <Lock className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        <span>{item.isPrivate ? 'Private' : 'Shareable'}</span>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-md transition-colors"
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
