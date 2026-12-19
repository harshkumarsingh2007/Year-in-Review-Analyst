import { ShareableStory, SourceFileType, SourceItem } from '../types';

function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36).slice(-4)}`;
}

const ISO_DATE_RE = /\b(20\d{2}-\d{2}-\d{2})\b/;
const MONTH_NAME_RE = /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(20\d{2})\b/i;

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

export function extractDateFromText(text: string, fallbackName = ''): string | null {
  const combined = `${fallbackName}\n${text.slice(0, 600)}`;
  const iso = combined.match(ISO_DATE_RE);
  if (iso) return iso[1];

  const monthMatch = combined.match(MONTH_NAME_RE);
  if (monthMatch) {
    const mm = MONTH_MAP[monthMatch[1].toLowerCase()];
    if (mm) return `${monthMatch[2]}-${mm}-01`;
  }

  const ym = combined.match(/\b(20\d{2})-(0[1-9]|1[0-2])\b/);
  if (ym) return `${ym[1]}-${ym[2]}-01`;

  return null;
}

export function buildPreview(text: string, maxLen = 140): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLen) return compact;
  return `${compact.slice(0, maxLen).trim()}...`;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function countLines(text: string): number {
  if (!text) return 0;
  return text.split(/\r?\n/).length;
}

export function detectFileType(fileName: string): SourceFileType {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv')) return 'csv';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  if (lower.endsWith('.json')) return 'json';
  return 'txt';
}

function parseCsvRows(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const next = raw[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      if (ch === '\r') i++;
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else if (ch !== '\r') {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) rows.push(row);
  return rows;
}

function inferSensitiveFlag(title: string, content: string): boolean {
  const lower = `${title} ${content.slice(0, 400)}`.toLowerCase();
  return /\b(therapy|medical|diagnosis|salary|payroll|pip\b|confidential|nda|private note|board runway|hr review)\b/.test(lower);
}

function prettyTitleFromFilename(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '');
  return base
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || 'Uploaded Entry';
}

export function parseUploadedFile(fileName: string, content: string): SourceItem[] {
  const fileType = detectFileType(fileName);
  const cleaned = content.trim();
  if (!cleaned) return [];

  // For CSV files: keep as a single structured table record (or readable summary) so citations point cleanly to lines
  if (fileType === 'csv') {
    const rows = parseCsvRows(cleaned);
    const rowCount = Math.max(0, rows.length - 1);
    const dateFromFile = extractDateFromText(cleaned, fileName);
    const formatted = rows.length > 0
      ? rows.map((r) => r.join(' | ')).join('\n')
      : cleaned;
    const title = prettyTitleFromFilename(fileName);
    return [
      {
        id: createId('csv'),
        title,
        fileName,
        fileType: 'csv',
        date: dateFromFile,
        entryType: `${rowCount} rows CSV`,
        rawContent: formatted.slice(0, 12000),
        preview: buildPreview(formatted),
        wordCount: countWords(formatted),
        lineCount: countLines(formatted),
        isPrivate: inferSensitiveFlag(title, formatted),
        datasetTag: 'custom',
      },
    ];
  }

  // For JSON files: format cleanly for readability & line citations
  if (fileType === 'json') {
    let readable = cleaned;
    let entryType = 'JSON log';
    try {
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) {
        entryType = `${parsed.length} items JSON`;
        readable = parsed
          .slice(0, 60)
          .map((item, idx) => {
            if (typeof item === 'object' && item !== null) {
              const pairs = Object.entries(item)
                .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
                .join(' | ');
              return `[${idx + 1}] ${pairs}`;
            }
            return `[${idx + 1}] ${String(item)}`;
          })
          .join('\n');
      } else {
        readable = JSON.stringify(parsed, null, 2);
      }
    } catch {
      readable = cleaned;
    }
    const title = prettyTitleFromFilename(fileName);
    return [
      {
        id: createId('json'),
        title,
        fileName,
        fileType: 'json',
        date: extractDateFromText(readable, fileName),
        entryType,
        rawContent: readable.slice(0, 12000),
        preview: buildPreview(readable),
        wordCount: countWords(readable),
        lineCount: countLines(readable),
        isPrivate: inferSensitiveFlag(title, readable),
        datasetTag: 'custom',
      },
    ];
  }

  // For Markdown / TXT: detect if file contains multiple clearly separated dated headings (## 2026-...)
  const headingChunks = cleaned.split(/\n(?=##\s+\d{4}-\d{2}|^#\s+\d{4}-\d{2})/m).filter((c) => c.trim().length > 0);
  if (headingChunks.length > 1 && headingChunks.length <= 15) {
    return headingChunks.map((chunk, idx) => {
      const firstLine = chunk.split('\n')[0].replace(/^#+\s*/, '').trim();
      const title = firstLine || `${prettyTitleFromFilename(fileName)} (${idx + 1})`;
      return {
        id: createId('note'),
        title: title.slice(0, 90),
        fileName,
        fileType,
        date: extractDateFromText(chunk, fileName),
        entryType: fileType === 'md' ? 'Markdown note' : 'Text note',
        rawContent: chunk.trim().slice(0, 8000),
        preview: buildPreview(chunk),
        wordCount: countWords(chunk),
        lineCount: countLines(chunk),
        isPrivate: inferSensitiveFlag(title, chunk),
        datasetTag: 'custom',
      };
    });
  }

  const title = prettyTitleFromFilename(fileName);
  return [
    {
      id: createId(fileType),
      title,
      fileName,
      fileType,
      date: extractDateFromText(cleaned, fileName),
      entryType: fileType === 'md' ? 'Markdown note' : 'Text note',
      rawContent: cleaned.slice(0, 12000),
      preview: buildPreview(cleaned),
      wordCount: countWords(cleaned),
      lineCount: countLines(cleaned),
      isPrivate: inferSensitiveFlag(title, cleaned),
      datasetTag: 'custom',
    },
  ];
}

export function parsePastedText(titleInput: string, dateInput: string, rawText: string, isPrivate: boolean): SourceItem | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;
  const date = dateInput.trim() || extractDateFromText(cleaned);
  const title = titleInput.trim() || `Pasted Note ${date || 'Entry'}`;
  return {
    id: createId('paste'),
    title,
    fileName: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'pasted-note'}.txt`,
    fileType: 'paste',
    date,
    entryType: 'Pasted text',
    rawContent: cleaned.slice(0, 12000),
    preview: buildPreview(cleaned),
    wordCount: countWords(cleaned),
    lineCount: countLines(cleaned),
    isPrivate,
    datasetTag: 'custom',
  };
}

export function computeDateRange(items: SourceItem[]): string {
  const dated = items
    .map((i) => i.date)
    .filter((d): d is string => Boolean(d))
    .sort();
  if (dated.length === 0) return 'No dates detected';
  const format = (iso: string) => {
    const parsed = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };
  const first = format(dated[0]);
  const last = format(dated[dated.length - 1]);
  return first === last ? first : `${first} – ${last}`;
}

export function redactTextPreview(preview: string): string {
  const length = Math.min(Math.max(preview.length, 24), 72);
  return '█'.repeat(Math.floor(length / 4)) + ' ' + '█'.repeat(Math.floor(length / 5)) + ' ' + '█'.repeat(Math.floor(length / 4));
}

export function filterStoryForPrivacy(story: ShareableStory | null, privateIds: Set<string>): {
  safeStory: ShareableStory | null;
  strippedCount: number;
} {
  if (!story) return { safeStory: null, strippedCount: 0 };
  if (privateIds.size === 0) return { safeStory: story, strippedCount: 0 };

  let strippedCount = 0;
  const keepIfSafe = <T extends { sourceItemIds?: string[] }>(arr: T[]): T[] => {
    return arr.filter((entry) => {
      const ids = entry.sourceItemIds || [];
      const touchesPrivate = ids.some((id) => privateIds.has(id));
      if (touchesPrivate) strippedCount++;
      return !touchesPrivate;
    });
  };

  const safeStory: ShareableStory = {
    ...story,
    keyStats: keepIfSafe(story.keyStats || []),
    highlights: keepIfSafe(story.highlights || []),
    lessons: keepIfSafe(story.lessons || []),
    usedItemIds: (story.usedItemIds || []).filter((id) => !privateIds.has(id)),
  };

  return { safeStory, strippedCount };
}

export interface ExtraStorySections {
  turningPoint?: { title: string; body: string; dateLabel?: string } | null;
  hardestStretch?: { title: string; body: string; dateLabel?: string } | null;
  nextYearFocus?: { label: string; detail: string }[];
}

export function storyToMarkdown(
  story: ShareableStory,
  excludedPrivateCount: number,
  extra?: ExtraStorySections
): string {
  const lines: string[] = [
    `# 1. ${story.title}`,
    `*${story.subtitle}*`,
    '',
    `> Period: ${story.periodLabel} · Privacy Check: ${excludedPrivateCount} private item${excludedPrivateCount === 1 ? '' : 's'} excluded`,
    '',
    story.editorialLead,
    '',
    '## 2. Key Stats',
    '',
  ];

  for (const stat of story.keyStats || []) {
    lines.push(`- **${stat.value}** — ${stat.label} (${stat.context})`);
  }

  lines.push('', '## 3. Top 3 Highlights', '');
  for (const h of (story.highlights || []).slice(0, 3)) {
    lines.push(`### ${h.title} (${h.dateLabel})`, h.summary, '');
  }

  if (extra?.turningPoint) {
    lines.push(
      '## 4. Biggest Turning Point',
      `### ${extra.turningPoint.title}${extra.turningPoint.dateLabel ? ` (${extra.turningPoint.dateLabel})` : ''}`,
      extra.turningPoint.body,
      ''
    );
  }

  if (extra?.hardestStretch) {
    lines.push(
      '## 5. Hardest Stretch',
      `### ${extra.hardestStretch.title}${extra.hardestStretch.dateLabel ? ` (${extra.hardestStretch.dateLabel})` : ''}`,
      extra.hardestStretch.body,
      ''
    );
  }

  lines.push('## 6. Lessons Learned', '');
  for (const l of story.lessons || []) {
    lines.push(`- **${l.headline}:** ${l.body}`);
  }

  lines.push('', '## 7. Next-Year Focus', '', story.closingReflection, '');
  if (extra?.nextYearFocus && extra.nextYearFocus.length > 0) {
    for (const item of extra.nextYearFocus) {
      lines.push(`- **${item.label}:** ${item.detail}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
