import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  evaluateCitationsAndStrength,
  sanitizeStoryInCode,
} from './src/utils/verification.ts';
import type { Citation, EvidenceStrength, ShareableStory } from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface IncomingItem {
  id: string;
  title: string;
  fileName: string;
  fileType: string;
  date: string | null;
  entryType: string;
  rawContent: string;
  isPrivate: boolean;
}

function sanitizeItems(raw: unknown): IncomingItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 80)
    .map((entry) => {
      const obj = entry as Record<string, unknown>;
      return {
        id: String(obj.id || '').slice(0, 80),
        title: String(obj.title || 'Untitled entry').slice(0, 160),
        fileName: String(obj.fileName || 'entry.txt').slice(0, 160),
        fileType: String(obj.fileType || 'txt').slice(0, 16),
        date: obj.date ? String(obj.date).slice(0, 32) : null,
        entryType: String(obj.entryType || 'note').slice(0, 40),
        rawContent: String(obj.rawContent || '').slice(0, 8000),
        isPrivate: Boolean(obj.isPrivate),
      };
    })
    .filter((item) => item.id.length > 0 && item.rawContent.trim().length > 0);
}

function formatCorpus(items: IncomingItem[], includePrivacyFlag = false): string {
  return items
    .map((item, idx) => {
      const numberedLines = item.rawContent
        .split(/\r?\n/)
        .slice(0, 120)
        .map((line, lineIdx) => `L${lineIdx + 1}: ${line}`)
        .join('\n');
      const privacyTag = includePrivacyFlag
        ? item.isPrivate
          ? ' | PRIVACY: PRIVATE'
          : ' | PRIVACY: SHAREABLE'
        : '';
      return `[SOURCE ${idx + 1}] id=${item.id} | title="${item.title}" | file="${item.fileName}" | type=${item.entryType} | date=${item.date || 'undated'}${privacyTag}\n${numberedLines}`;
    })
    .join('\n\n---\n\n');
}

function parseJsonResponse<T>(text: string | undefined, fallbackMessage: string): T {
  const cleaned = (text || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error(fallbackMessage);
  }
  return JSON.parse(cleaned) as T;
}

function mapApiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string; code?: number };
  const rawMessage = errObj?.message || 'Unexpected Gemini API error.';
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured. Please check your key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || errObj.status === 403) {
    return {
      status: 403,
      message: 'Your Gemini API key was rejected or lacks permission. Please verify it in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || errObj.status === 429) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (rawMessage.includes('NOT_FOUND') || errObj.status === 404) {
    return {
      status: 404,
      message: `Model "${MODEL_NAME}" was not found. Please check model availability.`,
    };
  }
  return {
    status: errObj.status && errObj.status >= 400 && errObj.status < 600 ? errObj.status : 502,
    message: rawMessage.slice(0, 320),
  };
}

const CITATION_SCHEMA = {
  type: 'object',
  properties: {
    itemId: { type: 'string' },
    sourceTitle: { type: 'string' },
    date: { type: 'string' },
    lineRef: { type: 'string' },
    snippet: { type: 'string' },
  },
  required: ['itemId', 'sourceTitle', 'date', 'lineRef', 'snippet'],
};

const INSIGHT_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    claim: { type: 'string' },
    whyItMatters: { type: 'string' },
    category: { type: 'string', enum: ['pattern', 'turning_point', 'blind_spot'] },
    evidenceStrength: { type: 'string', enum: ['strong', 'moderate', 'thin'] },
    limitationNote: { type: 'string' },
    citations: { type: 'array', items: CITATION_SCHEMA },
  },
  required: ['id', 'title', 'claim', 'whyItMatters', 'category', 'evidenceStrength', 'limitationNote', 'citations'],
};

const PLAN_GOAL_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    detail: { type: 'string' },
    metricOrSignal: { type: 'string' },
    linkedInsightIds: { type: 'array', items: { type: 'string' } },
    linkedItemIds: { type: 'array', items: { type: 'string' } },
  },
  required: ['id', 'title', 'detail', 'metricOrSignal', 'linkedInsightIds', 'linkedItemIds'],
};

const STORY_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    subtitle: { type: 'string' },
    periodLabel: { type: 'string' },
    editorialLead: { type: 'string' },
    keyStats: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          value: { type: 'string' },
          context: { type: 'string' },
          sourceItemIds: { type: 'array', items: { type: 'string' } },
        },
        required: ['label', 'value', 'context', 'sourceItemIds'],
      },
    },
    highlights: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          dateLabel: { type: 'string' },
          sourceItemIds: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'summary', 'dateLabel', 'sourceItemIds'],
      },
    },
    lessons: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          body: { type: 'string' },
          sourceItemIds: { type: 'array', items: { type: 'string' } },
        },
        required: ['headline', 'body', 'sourceItemIds'],
      },
    },
    closingReflection: { type: 'string' },
    usedItemIds: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'title',
    'subtitle',
    'periodLabel',
    'editorialLead',
    'keyStats',
    'highlights',
    'lessons',
    'closingReflection',
    'usedItemIds',
  ],
};

const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    yearLabel: { type: 'string' },
    keepDoing: { type: 'array', items: PLAN_GOAL_SCHEMA },
    stopReduce: { type: 'array', items: PLAN_GOAL_SCHEMA },
    startExperiment: { type: 'array', items: PLAN_GOAL_SCHEMA },
    quarters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          quarter: { type: 'string', enum: ['Q1', 'Q2', 'Q3', 'Q4'] },
          focus: { type: 'string' },
          goals: { type: 'array', items: PLAN_GOAL_SCHEMA },
        },
        required: ['quarter', 'focus', 'goals'],
      },
    },
  },
  required: ['yearLabel', 'keepDoing', 'stopReduce', 'startExperiment', 'quarters'],
};

async function generateIsolatedShareableStory(
  shareableItems: IncomingItem[],
  privateCount: number,
  datasetLabel: string,
  safeInsightsSummary: string,
  safeChallengesSummary: string
): Promise<ShareableStory> {
  // CRITICAL PRIVACY GUARANTEE:
  // Only non-private items enter this function. Double-filter here in code defensively.
  const strictlyPublicItems = shareableItems.filter((i) => !i.isPrivate);

  if (strictlyPublicItems.length === 0) {
    return {
      title: 'No Shareable Entries Selected',
      subtitle: 'Unmark at least one source entry to build a public Year-in-Review Story.',
      periodLabel: datasetLabel || 'Year in Review',
      editorialLead:
        'All uploaded entries are currently marked Private and excluded in code before calling the Story generator.',
      keyStats: [],
      highlights: [],
      lessons: [],
      closingReflection:
        'Whenever you mark an entry shareable, regenerate your story to create a privacy-safe edition.',
      generatedWithPrivateCount: privateCount,
      usedItemIds: [],
      strippedForPrivacyCount: 0,
    };
  }

  const safeCorpus = formatCorpus(strictlyPublicItems, false);
  const prompt = `Dataset label: ${datasetLabel}
Shareable source entries (${strictlyPublicItems.length} total; all private entries were already excluded in code before this call):

${safeInsightsSummary ? `SHAREABLE INSIGHTS (strictly non-private):\n${safeInsightsSummary}\n\n` : ''}${safeChallengesSummary ? `REVISED CONCLUSIONS (strictly non-private):\n${safeChallengesSummary}\n\n` : ''}SHAREABLE SOURCE CORPUS:
${safeCorpus}

Write a polished, honest, editorial Year-in-Review Shareable Story grounded strictly in the sources above. Cite exact sourceItemIds from the corpus headers (id=...). Return strictly valid JSON.`;

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    input: prompt,
    system_instruction:
      'You write an evocative, candid, editorial Year-in-Review story suitable for sharing publicly with friends, peers, or a team. Every stat, highlight, quote, and lesson must come strictly from the provided shareable corpus and reference real sourceItemIds from it. Never invent facts, numbers, or themes absent from this corpus.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: STORY_SCHEMA,
    },
  });

  const parsed = parseJsonResponse<ShareableStory>(
    interaction.output_text,
    'Gemini returned an empty story response.'
  );

  return {
    ...parsed,
    generatedWithPrivateCount: privateCount,
  };
}

const app = express();
app.use(express.json({ limit: '4mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, model: MODEL_NAME, configured: Boolean(process.env.GEMINI_API_KEY) });
});

// 1. Full Year Analysis
// NOTE: Shareable Story is ALWAYS generated in an isolated Gemini call that receives ONLY non-private items.
app.post('/api/analyze', async (req: Request, res: Response) => {
  try {
    const allItems = sanitizeItems(req.body?.items);
    const excludePrivateFromAnalysis = req.body?.excludePrivateFromAnalysis !== false;
    const datasetLabel = String(req.body?.datasetLabel || 'Uploaded Records').slice(0, 120);

    if (allItems.length === 0) {
      res.status(400).json({ error: 'Please upload or load at least one source entry before analyzing.' });
      return;
    }

    const privateItems = allItems.filter((item) => item.isPrivate);
    const shareableItems = allItems.filter((item) => !item.isPrivate);
    const analysisItems = excludePrivateFromAnalysis ? shareableItems : allItems;

    if (analysisItems.length === 0) {
      res.status(400).json({
        error: 'Every source item is currently marked Private and excluded from analysis. Unmark at least one item or turn off exclusion in the sidebar.',
      });
      return;
    }

    const corpusText = formatCorpus(analysisItems, true);
    const systemInstruction = `You are the Year-in-Review Analyst — an honest, disciplined, evidence-first reflection analyst.
Your job is to synthesize a person's or team's year from the provided source entries into:
1. Structured insights across three categories: "pattern" (3-4 items), "turning_point" (3-4 items), and "blind_spot" (3-4 items).
2. A monthly activity summary covering only months actually present or clearly implied by the dates in the corpus (return empty array if undated).
3. A realistic, concrete Next-Year Plan organized by keepDoing (3 items), stopReduce (3 items), startExperiment (3 items), and quarters (Q1, Q2, Q3, Q4 with 2 goals each).

NON-NEGOTIABLE GROUNDING RULES:
- Every single insight MUST include at least 1 exact citation referencing a real "itemId" from the provided sources, the exact lineRef (e.g., "L3"), the date, sourceTitle, and an EXACT VERBATIM short snippet (8-20 words) copied CHARACTER-FOR-CHARACTER from a single line of that source (do NOT paraphrase, merge lines, or alter punctuation).
- NEVER hallucinate facts, metrics, dates, or events absent from the sources.
- Whenever evidence is sparse, single-source, or missing key months/dimensions, set evidenceStrength to "thin" and write a plain, honest limitationNote explaining exactly what data is missing.
- Set evidenceStrength to "strong" only when 2+ sources or multiple concrete rows clearly corroborate the claim; "moderate" when solidly grounded in 1 detailed source or mixed clues.
- Keep prose crisp, candid, warm, and free of corporate buzzwords or hype.`;

    const analysisPrompt = `Dataset label: ${datasetLabel}
Total uploaded items: ${allItems.length}
Items included in analysis: ${analysisItems.length}
Excluded private items: ${privateItems.length}

SOURCE CORPUS:
${corpusText}

Return strictly valid JSON matching the requested schema. Use exact itemId strings from the corpus headers (id=...). Copy snippets verbatim character-for-character from the source lines.`;

    // Run Analysis call AND isolated Story call in parallel!
    // Story call NEVER sees privateItems under ANY setting!
    const [analysisInteraction, rawStory] = await Promise.all([
      ai.interactions.create({
        model: MODEL_NAME,
        input: analysisPrompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'object',
                properties: {
                  headline: { type: 'string' },
                  overview: { type: 'string' },
                  dataQualityNote: { type: 'string' },
                  periodLabel: { type: 'string' },
                  thinEvidenceCount: { type: 'number' },
                },
                required: ['headline', 'overview', 'dataQualityNote', 'periodLabel', 'thinEvidenceCount'],
              },
              patterns: { type: 'array', items: INSIGHT_SCHEMA },
              turningPoints: { type: 'array', items: INSIGHT_SCHEMA },
              blindSpots: { type: 'array', items: INSIGHT_SCHEMA },
              monthlyActivity: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    month: { type: 'string' },
                    entryCount: { type: 'number' },
                    toneScore: { type: 'number' },
                    label: { type: 'string' },
                  },
                  required: ['month', 'entryCount', 'toneScore', 'label'],
                },
              },
              nextYearPlan: PLAN_SCHEMA,
            },
            required: ['summary', 'patterns', 'turningPoints', 'blindSpots', 'monthlyActivity', 'nextYearPlan'],
          },
        },
      }),
      generateIsolatedShareableStory(shareableItems, privateItems.length, datasetLabel, '', ''),
    ]);

    const parsed = parseJsonResponse<Record<string, unknown>>(
      analysisInteraction.output_text,
      'Gemini returned an empty analysis response. Please try again.'
    );

    const normalizeAndVerifyInsights = (arr: unknown, defaultCat: 'pattern' | 'turning_point' | 'blind_spot') => {
      if (!Array.isArray(arr)) return [];
      return arr.map((raw, idx) => {
        const obj = raw as Record<string, unknown>;
        const verified = evaluateCitationsAndStrength(
          obj.citations as Citation[] | undefined,
          obj.evidenceStrength as EvidenceStrength | undefined,
          typeof obj.limitationNote === 'string' ? obj.limitationNote : '',
          analysisItems
        );
        return {
          ...obj,
          id: String(obj.id || `${defaultCat}-${idx + 1}`),
          category: defaultCat,
          citations: verified.citations,
          evidenceStrength: verified.evidenceStrength,
          limitationNote: verified.limitationNote,
          revisionHistory: [],
          revisedAfterChallenge: false,
        };
      });
    };

    const patterns = normalizeAndVerifyInsights(parsed.patterns, 'pattern');
    const turningPoints = normalizeAndVerifyInsights(parsed.turningPoints, 'turning_point');
    const blindSpots = normalizeAndVerifyInsights(parsed.blindSpots, 'blind_spot');

    const thinCount = [...patterns, ...turningPoints, ...blindSpots].filter(
      (i) => i.evidenceStrength === 'thin'
    ).length;

    const rawSummary = (parsed.summary || {}) as Record<string, unknown>;

    // Defense-in-depth code-level scrubbing on the Story against ALL private items
    const { safeStory } = sanitizeStoryInCode(rawStory, allItems);

    res.json({
      analysis: {
        summary: {
          headline: String(rawSummary.headline || 'Year in Review'),
          overview: String(rawSummary.overview || ''),
          dataQualityNote: String(rawSummary.dataQualityNote || ''),
          periodLabel: String(rawSummary.periodLabel || 'Full Year'),
          thinEvidenceCount: thinCount,
        },
        patterns,
        turningPoints,
        blindSpots,
        monthlyActivity: Array.isArray(parsed.monthlyActivity) ? parsed.monthlyActivity : [],
        analyzedAt: new Date().toISOString(),
        analyzedItemIds: analysisItems.map((i) => i.id),
        excludedPrivateIds: excludePrivateFromAnalysis ? privateItems.map((i) => i.id) : [],
      },
      nextYearPlan: parsed.nextYearPlan,
      shareableStory: safeStory,
    });
  } catch (error) {
    console.error('[/api/analyze] error:', error);
    const { status, message } = mapApiError(error);
    res.status(status).json({ error: message });
  }
});

// 2. Interactive Q&A
app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const question = String(req.body?.question || '').trim().slice(0, 1500);
    const allItems = sanitizeItems(req.body?.items);
    const excludePrivateFromAnalysis = req.body?.excludePrivateFromAnalysis !== false;
    const history = Array.isArray(req.body?.messages) ? req.body.messages.slice(-8) : [];
    const challenges = Array.isArray(req.body?.challenges) ? req.body.challenges.slice(-12) : [];
    const insights = Array.isArray(req.body?.insights) ? req.body.insights.slice(0, 15) : [];

    if (!question) {
      res.status(400).json({ error: 'Please enter a question to ask about your year.' });
      return;
    }

    const activeItems = excludePrivateFromAnalysis ? allItems.filter((i) => !i.isPrivate) : allItems;
    if (activeItems.length === 0) {
      res.status(400).json({ error: 'No accessible source entries are available for Q&A.' });
      return;
    }

    const corpusText = formatCorpus(activeItems, true);
    const historyText = history
      .map((m: { role?: string; content?: string }) => `${m.role === 'user' ? 'USER' : 'ANALYST'}: ${String(m.content || '').slice(0, 800)}`)
      .join('\n');

    const privateIdSet = new Set(allItems.filter((i) => i.isPrivate).map((i) => i.id));
    const safeChallenges = excludePrivateFromAnalysis
      ? challenges.filter(
          (c: { sourceItemIds?: string[] }) =>
            !Array.isArray(c.sourceItemIds) || !c.sourceItemIds.some((id) => privateIdSet.has(id))
        )
      : challenges;

    const challengeText =
      safeChallenges.length > 0
        ? safeChallenges
            .map(
              (c: { targetTitle?: string; userChallenge?: string; updatedClaim?: string }) =>
                `- User challenged "${c.targetTitle}": "${c.userChallenge}" -> Updated conclusion: "${c.updatedClaim}"`
            )
            .join('\n')
        : 'None yet.';

    const insightsText = insights
      .filter((ins: { citations?: Citation[] }) => {
        if (!excludePrivateFromAnalysis) return true;
        return !(ins.citations || []).some((c) => privateIdSet.has(c.itemId));
      })
      .map(
        (ins: { title?: string; claim?: string; revisedAfterChallenge?: boolean }) =>
          `- ${ins.title}${ins.revisedAfterChallenge ? ' [Revised after user challenge]' : ''}: ${String(ins.claim || '').slice(0, 260)}`
      )
      .join('\n');

    const systemInstruction = `You are the Year-in-Review Analyst answering follow-up questions strictly from the user's source corpus.
- Cite exact sources using itemId, sourceTitle, date, lineRef (e.g. L4), and EXACT VERBATIM short snippets copied character-for-character from a single line of the source.
- If the corpus does NOT contain enough evidence to answer the question confidently, set evidenceStrength to "thin" and plainly admit what is missing in both answer and limitationNote.
- Respect all prior user challenges and revised insights listed below so your answers stay consistent with updated conclusions.
- Keep answers direct, honest, well-structured, and free of fluff.`;

    const prompt = `CURRENT INSIGHTS (includes revisions):
${insightsText || 'None generated yet.'}

PRIOR CHALLENGES & REVISIONS:
${challengeText}

RECENT CONVERSATION:
${historyText || '(Start of conversation)'}

SOURCE CORPUS:
${corpusText}

USER QUESTION:
${question}

Return strictly valid JSON.`;

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            answer: { type: 'string' },
            evidenceStrength: { type: 'string', enum: ['strong', 'moderate', 'thin'] },
            limitationNote: { type: 'string' },
            citations: { type: 'array', items: CITATION_SCHEMA },
            relatedInsightIds: { type: 'array', items: { type: 'string' } },
            targetTitle: { type: 'string' },
          },
          required: ['answer', 'evidenceStrength', 'limitationNote', 'citations', 'relatedInsightIds', 'targetTitle'],
        },
      },
    });

    const parsed = parseJsonResponse<Record<string, unknown>>(
      interaction.output_text,
      'Gemini returned an empty chat response.'
    );

    const verified = evaluateCitationsAndStrength(
      parsed.citations as Citation[] | undefined,
      parsed.evidenceStrength as EvidenceStrength | undefined,
      typeof parsed.limitationNote === 'string' ? parsed.limitationNote : '',
      activeItems
    );

    res.json({
      ...parsed,
      citations: verified.citations,
      evidenceStrength: verified.evidenceStrength,
      limitationNote: verified.limitationNote,
    });
  } catch (error) {
    console.error('[/api/chat] error:', error);
    const { status, message } = mapApiError(error);
    res.status(status).json({ error: message });
  }
});

// 3. Challenge a Conclusion
app.post('/api/challenge', async (req: Request, res: Response) => {
  try {
    const targetTitle = String(req.body?.targetTitle || 'Insight').slice(0, 200);
    const currentClaim = String(req.body?.currentClaim || '').slice(0, 2000);
    const currentWhy = String(req.body?.currentWhy || '').slice(0, 1500);
    const userChallenge = String(req.body?.userChallenge || '').trim().slice(0, 2000);
    const allItems = sanitizeItems(req.body?.items);
    const excludePrivateFromAnalysis = req.body?.excludePrivateFromAnalysis !== false;

    if (!userChallenge) {
      res.status(400).json({ error: 'Please explain your pushback or missing context.' });
      return;
    }

    const activeItems = excludePrivateFromAnalysis ? allItems.filter((i) => !i.isPrivate) : allItems;
    const corpusText = activeItems.length > 0 ? formatCorpus(activeItems, true) : '(No source corpus provided)';

    const systemInstruction = `You are the Year-in-Review Analyst handling a user challenge to one of your previous conclusions.
Be intellectually honest, non-defensive, and grounded in evidence:
1. Re-evaluate the previous claim alongside the user's pushback/missing context and the original source entries.
2. Produce a revised updatedTitle, updatedClaim, updatedWhyItMatters, honest evidenceStrength ("strong" | "moderate" | "thin"), limitationNote, and a concise revisionSummary explaining what changed and why.
3. Cite exact verbatim snippets copied character-for-character from a single line of the source corpus.
4. Always provide a concrete suggestedPlanAdjustment (bucket: "keepDoing", "stopReduce", "startExperiment", "Q1", "Q2", "Q3", or "Q4") translating the revised conclusion into an updated Next-Year Plan goal.
5. Also provide a concise storyUpdate ({ headline, summary, lessonHeadline, lessonBody }) summarizing this revised insight cleanly for the Shareable Story (never mention private entries inside storyUpdate).`;

    const prompt = `PREVIOUS CONCLUSION:
Title: ${targetTitle}
Claim: ${currentClaim}
Why it mattered: ${currentWhy || '(n/a)'}

USER'S CHALLENGE / NEW CONTEXT:
${userChallenge}

SOURCE CORPUS:
${corpusText}

Return strictly valid JSON.`;

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            updatedTitle: { type: 'string' },
            updatedClaim: { type: 'string' },
            updatedWhyItMatters: { type: 'string' },
            evidenceStrength: { type: 'string', enum: ['strong', 'moderate', 'thin'] },
            limitationNote: { type: 'string' },
            revisionSummary: { type: 'string' },
            citations: { type: 'array', items: CITATION_SCHEMA },
            suggestedPlanAdjustment: {
              anyOf: [
                { type: 'null' },
                {
                  type: 'object',
                  properties: {
                    bucket: {
                      type: 'string',
                      enum: ['keepDoing', 'stopReduce', 'startExperiment', 'Q1', 'Q2', 'Q3', 'Q4'],
                    },
                    title: { type: 'string' },
                    detail: { type: 'string' },
                    metricOrSignal: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['bucket', 'title', 'detail', 'metricOrSignal', 'reason'],
                },
              ],
            },
            storyUpdate: {
              type: 'object',
              properties: {
                headline: { type: 'string' },
                summary: { type: 'string' },
                lessonHeadline: { type: 'string' },
                lessonBody: { type: 'string' },
              },
              required: ['headline', 'summary', 'lessonHeadline', 'lessonBody'],
            },
          },
          required: [
            'updatedTitle',
            'updatedClaim',
            'updatedWhyItMatters',
            'evidenceStrength',
            'limitationNote',
            'revisionSummary',
            'citations',
            'suggestedPlanAdjustment',
            'storyUpdate',
          ],
        },
      },
    });

    const parsed = parseJsonResponse<Record<string, unknown>>(
      interaction.output_text,
      'Gemini returned an empty revision response.'
    );

    const verified = evaluateCitationsAndStrength(
      parsed.citations as Citation[] | undefined,
      parsed.evidenceStrength as EvidenceStrength | undefined,
      typeof parsed.limitationNote === 'string' ? parsed.limitationNote : '',
      activeItems
    );

    res.json({
      ...parsed,
      citations: verified.citations,
      evidenceStrength: verified.evidenceStrength,
      limitationNote: verified.limitationNote,
    });
  } catch (error) {
    console.error('[/api/challenge] error:', error);
    const { status, message } = mapApiError(error);
    res.status(status).json({ error: message });
  }
});

// 4. Regenerate Next-Year Plan
app.post('/api/regenerate-plan', async (req: Request, res: Response) => {
  try {
    const allItems = sanitizeItems(req.body?.items);
    const excludePrivateFromAnalysis = req.body?.excludePrivateFromAnalysis !== false;
    const insights = req.body?.insights || [];
    const challenges = Array.isArray(req.body?.challenges) ? req.body.challenges.slice(-15) : [];

    const activeItems = excludePrivateFromAnalysis ? allItems.filter((i) => !i.isPrivate) : allItems;
    if (activeItems.length === 0) {
      res.status(400).json({ error: 'No active source items available to build the Next-Year Plan.' });
      return;
    }

    const corpusText = formatCorpus(activeItems, true);
    const insightsText = JSON.stringify(insights).slice(0, 6000);
    const challengesText = JSON.stringify(challenges).slice(0, 3000);

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `Build a realistic, grounded Next-Year Plan incorporating the latest insights and user challenges.\n\nUPDATED INSIGHTS:\n${insightsText}\n\nUSER CHALLENGES & REVISIONS:\n${challengesText}\n\nSOURCE CORPUS:\n${corpusText}\n\nReturn strictly valid JSON.`,
      system_instruction:
        'You convert annual reflection findings and user challenges into an honest, sustainable Next-Year Plan organized by keepDoing, stopReduce, startExperiment, and quarters (Q1-Q4). Avoid hustle clichés. Make every goal specific, small enough to actually keep, and tied to linkedItemIds from the corpus.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PLAN_SCHEMA,
      },
    });

    const parsed = parseJsonResponse(interaction.output_text, 'Gemini returned an empty plan.');
    res.json({ nextYearPlan: parsed });
  } catch (error) {
    console.error('[/api/regenerate-plan] error:', error);
    const { status, message } = mapApiError(error);
    res.status(status).json({ error: message });
  }
});

// 5. Regenerate Privacy-Safe Shareable Story
// Strictly filters out private entries IN CODE before any Gemini call.
app.post('/api/regenerate-story', async (req: Request, res: Response) => {
  try {
    const allItems = sanitizeItems(req.body?.items);
    const clientExcludedPrivateCount = Number(req.body?.excludedPrivateCount) || 0;
    const datasetLabel = String(req.body?.datasetLabel || 'Year in Review').slice(0, 120);

    // Filter strictly IN CODE before any Gemini call
    const privateItems = allItems.filter((i) => i.isPrivate);
    const privateIdSet = new Set(privateItems.map((i) => i.id));
    const shareableItems = allItems.filter((i) => !i.isPrivate);
    const totalPrivateCount = Math.max(privateItems.length, clientExcludedPrivateCount);

    const rawChallenges = Array.isArray(req.body?.challenges) ? req.body.challenges.slice(-10) : [];
    const rawSafeInsights = Array.isArray(req.body?.safeInsights) ? req.body.safeInsights.slice(0, 12) : [];

    // Filter out any insight/challenge touching private IDs in code
    const safeInsights = rawSafeInsights.filter((ins: { citations?: Citation[] }) => {
      const cites = Array.isArray(ins?.citations) ? ins.citations : [];
      return !cites.some((c) => privateIdSet.has(c.itemId));
    });
    const safeChallenges = rawChallenges
      .filter((c: { sourceItemIds?: string[] }) => {
        const ids = Array.isArray(c?.sourceItemIds) ? c.sourceItemIds : [];
        return !ids.some((id) => privateIdSet.has(id));
      })
      .map((c: { targetTitle?: string; updatedClaim?: string }) => ({
        targetTitle: c.targetTitle,
        updatedClaim: c.updatedClaim,
      }));

    if (shareableItems.length === 0) {
      res.status(400).json({
        error: 'All entries are currently marked Private. Unmark at least one entry to generate a shareable story.',
      });
      return;
    }

    const rawStory = await generateIsolatedShareableStory(
      shareableItems,
      totalPrivateCount,
      datasetLabel,
      JSON.stringify(safeInsights).slice(0, 5000),
      JSON.stringify(safeChallenges).slice(0, 2000)
    );

    const { safeStory } = sanitizeStoryInCode(rawStory, allItems);
    res.json({ shareableStory: safeStory });
  } catch (error) {
    console.error('[/api/regenerate-story] error:', error);
    const { status, message } = mapApiError(error);
    res.status(status).json({ error: message });
  }
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection in server:', reason);
});

async function startServer() {
  let viteServer: Awaited<ReturnType<typeof createViteServer>> | null = null;

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  } else {
    viteServer = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(viteServer.middlewares);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Year-in-Review Analyst server listening on http://localhost:${PORT}`);
  });

  server.on('error', (err) => {
    console.error('HTTP server error:', err);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down server cleanly...`);
    server.close(async () => {
      if (viteServer) {
        try {
          await viteServer.close();
        } catch (err) {
          console.error('Error closing Vite dev server:', err);
        }
      }
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
