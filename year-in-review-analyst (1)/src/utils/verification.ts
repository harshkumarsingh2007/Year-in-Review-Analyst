import type { Citation, EvidenceStrength, ShareableStory } from '../types';

export interface VerifiableSource {
  id: string;
  title: string;
  rawContent: string;
  isPrivate: boolean;
  date?: string | null;
}

/**
 * Normalizes text for strict verbatim substring checks:
 * - strips wrapping quotes and trailing ellipsis
 * - removes optional leading line numbers like "L4:"
 * - collapses whitespace and lowercases
 */
export function normalizeForMatch(text: unknown): string {
  if (typeof text !== 'string') return '';
  return text
    .replace(/^[“"'`]+|[”"'`]+$/g, '')
    .replace(/^\.{3}|…/g, '')
    .replace(/\.{3}$|…$/g, '')
    .replace(/^L\d+:\s*/i, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function verifyCitationVerbatim(
  citation: Citation,
  sourcesById: Map<string, VerifiableSource>,
  allSources: VerifiableSource[],
  normCache?: Map<string, string>
): Citation {
  const safeCitation: Citation = citation && typeof citation === 'object'
    ? citation
    : { itemId: '', sourceTitle: '', date: 'Undated', lineRef: '', snippet: '' };
  const snippetNorm = normalizeForMatch(safeCitation.snippet || '');
  if (snippetNorm.length < 4) {
    return {
      ...safeCitation,
      verifiedVerbatim: false,
      verificationNote: 'Snippet is too short or missing to verify verbatim.',
    };
  }

  const getNormalized = (src: VerifiableSource): string => {
    if (normCache?.has(src.id)) return normCache.get(src.id)!;
    const norm = normalizeForMatch(src.rawContent);
    normCache?.set(src.id, norm);
    return norm;
  };

  // First check the specifically cited itemId
  const target = sourcesById.get(safeCitation.itemId);
  if (target) {
    const contentNorm = getNormalized(target);
    if (contentNorm.includes(snippetNorm)) {
      return {
        ...safeCitation,
        sourceTitle: safeCitation.sourceTitle || target.title,
        date: safeCitation.date || target.date || 'Undated',
        verifiedVerbatim: true,
        verificationNote: 'Matched verbatim in source.',
      };
    }

    // Handle multi-fragment quotes joined by "..."
    const fragments = snippetNorm
      .split(/\s*(?:\.{3}|…)\s*/)
      .map((f) => f.trim())
      .filter((f) => f.length >= 6);
    if (fragments.length >= 2 && fragments.every((f) => contentNorm.includes(f))) {
      return {
        ...safeCitation,
        sourceTitle: safeCitation.sourceTitle || target.title,
        date: safeCitation.date || target.date || 'Undated',
        verifiedVerbatim: true,
        verificationNote: 'Matched verbatim fragments in source.',
      };
    }
  }

  // Secondary check: verify if exact snippet appears verbatim in another loaded source
  for (const src of allSources) {
    const contentNorm = getNormalized(src);
    if (contentNorm.includes(snippetNorm)) {
      return {
        ...safeCitation,
        itemId: src.id,
        sourceTitle: src.title,
        date: src.date || safeCitation.date || 'Undated',
        verifiedVerbatim: true,
        verificationNote: 'Matched verbatim in uploaded corpus.',
      };
    }
  }

  return {
    ...safeCitation,
    verifiedVerbatim: false,
    verificationNote: 'Snippet was not found verbatim in the uploaded data.',
  };
}

export function evaluateCitationsAndStrength(
  rawCitations: Citation[] | undefined,
  declaredStrength: EvidenceStrength | undefined,
  declaredLimitation: string | undefined,
  sources: VerifiableSource[]
): {
  citations: Citation[];
  evidenceStrength: EvidenceStrength;
  limitationNote: string;
  unverifiedCount: number;
} {
  const safeSources = Array.isArray(sources) ? sources : [];
  const byId = new Map(safeSources.map((s) => [s.id, s]));
  const normCache = new Map<string, string>();
  const list = Array.isArray(rawCitations) ? rawCitations : [];
  const verifiedList = list.map((c) => verifyCitationVerbatim(c, byId, safeSources, normCache));
  const unverifiedCount = verifiedList.filter((c) => !c.verifiedVerbatim).length;

  let strength: EvidenceStrength = declaredStrength || 'thin';
  let limitation = (declaredLimitation || '').trim();

  if (verifiedList.length === 0) {
    strength = 'thin';
    limitation =
      limitation || 'No verbatim source citation could be attached to this claim.';
  } else if (unverifiedCount > 0) {
    strength = 'thin';
    const warning =
      unverifiedCount === verifiedList.length
        ? 'Cited snippet could not be found verbatim in the uploaded data.'
        : `${unverifiedCount} of ${verifiedList.length} cited snippets could not be found verbatim in the uploaded data.`;
    limitation = limitation ? `${warning} ${limitation}` : warning;
  }

  return {
    citations: verifiedList,
    evidenceStrength: strength,
    limitationNote: limitation,
    unverifiedCount,
  };
}

/**
 * Extracts distinctive phrases, titles, and currency/sensitive figures strictly from
 * private items so we can detect and strip accidental leaks in code.
 */
function normalizeForLeakCheck(text: string): string {
  return normalizeForMatch(text)
    .replace(/(\d),(\d)/g, '$1$2')
    .replace(/[^a-z0-9\s$'.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildPrivateLeakSignatures(
  privateItems: VerifiableSource[],
  publicItems: VerifiableSource[]
): string[] {
  if (privateItems.length === 0) return [];
  const publicCorpusNorm = publicItems
    .map((i) => normalizeForLeakCheck(i.rawContent + ' ' + i.title))
    .join('\n');

  const signatures = new Set<string>();

  for (const item of privateItems) {
    // Title if distinctive and absent from public corpus
    const normTitle = normalizeForLeakCheck(item.title);
    if (normTitle.length >= 10 && !publicCorpusNorm.includes(normTitle)) {
      signatures.add(normTitle);
    }

    // Specific dollar amounts (e.g. "$148,000", "$1.42m", "$94,000") normalized without commas
    const safeRawContent = typeof item.rawContent === 'string' ? item.rawContent : '';
    const moneyMatches = safeRawContent.match(/\$[\d,]+(?:\.\d+)?[mkb]?/gi) || [];
    for (const m of moneyMatches) {
      const nm = m.replace(/,/g, '').toLowerCase();
      if (nm.length >= 4 && !publicCorpusNorm.includes(nm)) {
        signatures.add(nm);
      }
    }

    // Distinctive 4-word windows from non-boilerplate lines
    const lines = safeRawContent.split(/\r?\n/);
    for (const line of lines) {
      const clean = normalizeForLeakCheck(line);
      const words = clean.split(/\s+/).filter((w) => w.length >= 3);
      if (words.length >= 4) {
        for (let i = 0; i <= words.length - 4 && signatures.size < 250; i += 2) {
          const phrase = words.slice(i, i + 4).join(' ');
          if (phrase.length >= 18 && !publicCorpusNorm.includes(phrase)) {
            signatures.add(phrase);
          }
        }
      }
    }
  }

  return Array.from(signatures);
}

export function textLeaksPrivateInfo(text: string, signatures: string[]): boolean {
  if (!text || signatures.length === 0) return false;
  const norm = normalizeForLeakCheck(text);
  for (const sig of signatures) {
    if (sig.length >= 4 && norm.includes(sig)) {
      return true;
    }
  }
  return false;
}

function stripLeakingSentences(text: string, signatures: string[], fallback = ''): {
  text: string;
  stripped: boolean;
} {
  if (!text || signatures.length === 0) return { text, stripped: false };
  if (!textLeaksPrivateInfo(text, signatures)) return { text, stripped: false };

  const sentences = text.split(/(?<=[.!?])\s+/);
  const safeSentences = sentences.filter((s) => !textLeaksPrivateInfo(s, signatures));
  if (safeSentences.length === 0) return { text: fallback, stripped: true };
  return { text: safeSentences.join(' '), stripped: true };
}

/**
 * Deterministic defense-in-depth sanitizer for Shareable Story.
 * Removes any stat/highlight/lesson/quote referencing a private ID OR matching
 * any distinctive phrase/figure from a private entry.
 */
export function sanitizeStoryInCode(
  story: ShareableStory | null,
  allSources: VerifiableSource[]
): { safeStory: ShareableStory | null; strippedCount: number } {
  if (!story) return { safeStory: null, strippedCount: 0 };

  const privateItems = allSources.filter((s) => s.isPrivate);
  if (privateItems.length === 0) {
    return { safeStory: story, strippedCount: 0 };
  }

  const publicItems = allSources.filter((s) => !s.isPrivate);
  const privateIds = new Set(privateItems.map((s) => s.id));
  const signatures = buildPrivateLeakSignatures(privateItems, publicItems);

  let strippedCount = 0;

  const isBlockUnsafe = (ids: string[] | undefined, combinedText: string): boolean => {
    if (Array.isArray(ids) && ids.some((id) => privateIds.has(id))) {
      return true;
    }
    return textLeaksPrivateInfo(combinedText, signatures);
  };

  const safeStats = (story.keyStats || []).filter((stat) => {
    const unsafe = isBlockUnsafe(stat.sourceItemIds, `${stat.label} ${stat.value} ${stat.context}`);
    if (unsafe) strippedCount++;
    return !unsafe;
  });

  const safeHighlights = (story.highlights || []).filter((h) => {
    const unsafe = isBlockUnsafe(h.sourceItemIds, `${h.title} ${h.summary} ${h.dateLabel}`);
    if (unsafe) strippedCount++;
    return !unsafe;
  });

  const safeLessons = (story.lessons || []).filter((l) => {
    const unsafe = isBlockUnsafe(l.sourceItemIds, `${l.headline} ${l.body}`);
    if (unsafe) strippedCount++;
    return !unsafe;
  });

  const leadRes = stripLeakingSentences(
    story.editorialLead || '',
    signatures,
    'A reflection built exclusively from the non-private records selected for sharing.'
  );
  if (leadRes.stripped) strippedCount++;

  const subRes = stripLeakingSentences(
    story.subtitle || '',
    signatures,
    'Key moments and lessons from shareable entries.'
  );
  if (subRes.stripped) strippedCount++;

  const closeRes = stripLeakingSentences(
    story.closingReflection || '',
    signatures,
    'Every insight above is drawn strictly from records marked shareable.'
  );
  if (closeRes.stripped) strippedCount++;

  const titleSafe = textLeaksPrivateInfo(story.title || '', signatures)
    ? 'Year in Review'
    : story.title;
  if (titleSafe !== story.title) strippedCount++;

  return {
    safeStory: {
      ...story,
      title: titleSafe,
      subtitle: subRes.text,
      editorialLead: leadRes.text,
      closingReflection: closeRes.text,
      keyStats: safeStats,
      highlights: safeHighlights,
      lessons: safeLessons,
      usedItemIds: (story.usedItemIds || []).filter((id) => !privateIds.has(id)),
      strippedForPrivacyCount: strippedCount,
    },
    strippedCount,
  };
}
