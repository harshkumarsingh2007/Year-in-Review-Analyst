import {
  AnalysisResult,
  ChallengeRecord,
  ChallengeResponse,
  ChatMessage,
  Citation,
  EvidenceStrength,
  InsightItem,
  NextYearPlan,
  ShareableStory,
  SourceItem,
} from '../types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({ error: 'Unexpected server response.' }));
  if (!response.ok) {
    throw new Error(payload?.error || `Request failed (${response.status}).`);
  }
  return payload as T;
}

export interface AnalyzeResponse {
  analysis: AnalysisResult;
  nextYearPlan: NextYearPlan;
  shareableStory: ShareableStory;
}

export async function runYearAnalysis(params: {
  items: SourceItem[];
  excludePrivateFromAnalysis: boolean;
  datasetLabel: string;
}): Promise<AnalyzeResponse> {
  return postJson<AnalyzeResponse>('/api/analyze', params);
}

export interface ChatResponse {
  answer: string;
  evidenceStrength: EvidenceStrength;
  limitationNote: string;
  citations: Citation[];
  relatedInsightIds: string[];
  targetTitle: string;
}

export async function askYearAnalyst(params: {
  question: string;
  messages: ChatMessage[];
  items: SourceItem[];
  insights: InsightItem[];
  challenges: ChallengeRecord[];
  excludePrivateFromAnalysis: boolean;
}): Promise<ChatResponse> {
  return postJson<ChatResponse>('/api/chat', params);
}

export async function submitInsightChallenge(params: {
  targetType: 'insight' | 'chat';
  targetTitle: string;
  currentClaim: string;
  currentWhy: string;
  userChallenge: string;
  items: SourceItem[];
  excludePrivateFromAnalysis: boolean;
}): Promise<ChallengeResponse> {
  return postJson<ChallengeResponse>('/api/challenge', params);
}

export async function regenerateNextYearPlan(params: {
  items: SourceItem[];
  insights: InsightItem[];
  challenges: ChallengeRecord[];
  excludePrivateFromAnalysis: boolean;
}): Promise<{ nextYearPlan: NextYearPlan }> {
  return postJson<{ nextYearPlan: NextYearPlan }>('/api/regenerate-plan', params);
}

export async function regenerateShareableStory(params: {
  items: SourceItem[];
  excludedPrivateCount: number;
  datasetLabel: string;
  safeInsights: InsightItem[];
  challenges: ChallengeRecord[];
}): Promise<{ shareableStory: ShareableStory }> {
  // Defense-in-depth: filter out private entries strictly on the client BEFORE fetch()
  const strictlyPublicItems = params.items.filter((i) => !i.isPrivate);
  return postJson<{ shareableStory: ShareableStory }>('/api/regenerate-story', {
    ...params,
    items: strictlyPublicItems,
  });
}
