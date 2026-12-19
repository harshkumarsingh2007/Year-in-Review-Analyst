export type WorkspaceTab = 'sources' | 'insights' | 'chat' | 'plan' | 'story';

export type InsightCategory = 'pattern' | 'turning_point' | 'blind_spot';

export type EvidenceStrength = 'strong' | 'moderate' | 'thin';

export type SourceFileType = 'md' | 'txt' | 'csv' | 'json' | 'paste';

export interface SourceItem {
  id: string;
  title: string;
  fileName: string;
  fileType: SourceFileType;
  date: string | null;
  entryType: string;
  rawContent: string;
  preview: string;
  wordCount: number;
  lineCount: number;
  isPrivate: boolean;
  datasetTag?: 'personal' | 'startup' | 'custom';
}

export interface Citation {
  itemId: string;
  sourceTitle: string;
  date: string;
  lineRef: string;
  snippet: string;
  verifiedVerbatim?: boolean;
  verificationNote?: string;
}

export interface RevisionEntry {
  id: string;
  timestamp: string;
  userChallenge: string;
  previousClaim: string;
  updatedClaim: string;
  revisionSummary: string;
}

export interface InsightItem {
  id: string;
  title: string;
  claim: string;
  whyItMatters: string;
  category: InsightCategory;
  evidenceStrength: EvidenceStrength;
  limitationNote: string;
  citations: Citation[];
  revisionHistory: RevisionEntry[];
  revisedAfterChallenge?: boolean;
}

export interface MonthlyMetric {
  month: string;
  entryCount: number;
  toneScore: number; // -2 to +2 inferred strictly from dated items, 0 if neutral/sparse
  label: string;
}

export interface AnalysisSummary {
  headline: string;
  overview: string;
  dataQualityNote: string;
  periodLabel: string;
  thinEvidenceCount: number;
}

export interface PlanGoal {
  id: string;
  title: string;
  detail: string;
  metricOrSignal: string;
  linkedInsightIds: string[];
  linkedItemIds: string[];
  completed?: boolean;
  updatedFromChallenge?: boolean;
  sourceNote?: string;
}

export interface QuarterMilestone {
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  focus: string;
  goals: PlanGoal[];
}

export interface NextYearPlan {
  yearLabel: string;
  keepDoing: PlanGoal[];
  stopReduce: PlanGoal[];
  startExperiment: PlanGoal[];
  quarters: QuarterMilestone[];
}

export interface StoryStat {
  label: string;
  value: string;
  context: string;
  sourceItemIds: string[];
}

export interface StoryHighlight {
  title: string;
  summary: string;
  dateLabel: string;
  sourceItemIds: string[];
  revisedAfterChallenge?: boolean;
}

export interface StoryLesson {
  headline: string;
  body: string;
  sourceItemIds: string[];
  revisedAfterChallenge?: boolean;
}

export interface ShareableStory {
  title: string;
  subtitle: string;
  periodLabel: string;
  editorialLead: string;
  keyStats: StoryStat[];
  highlights: StoryHighlight[];
  lessons: StoryLesson[];
  closingReflection: string;
  generatedWithPrivateCount: number;
  usedItemIds: string[];
  strippedForPrivacyCount?: number;
}

export interface AnalysisResult {
  summary: AnalysisSummary;
  patterns: InsightItem[];
  turningPoints: InsightItem[];
  blindSpots: InsightItem[];
  monthlyActivity: MonthlyMetric[];
  analyzedAt: string;
  analyzedItemIds: string[];
  excludedPrivateIds: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  evidenceStrength?: EvidenceStrength;
  limitationNote?: string;
  citations?: Citation[];
  relatedInsightIds?: string[];
  targetTitle?: string;
  revisionHistory?: RevisionEntry[];
  revisedAfterChallenge?: boolean;
  isError?: boolean;
  retryQuestion?: string;
}

export interface ChallengeRecord {
  id: string;
  timestamp: string;
  targetType: 'insight' | 'chat';
  targetId: string;
  targetTitle: string;
  userChallenge: string;
  previousClaim: string;
  updatedClaim: string;
  revisionSummary: string;
  sourceItemIds?: string[];
}

export interface PlanAdjustmentSuggestion {
  bucket: 'keepDoing' | 'stopReduce' | 'startExperiment' | 'Q1' | 'Q2' | 'Q3' | 'Q4';
  title: string;
  detail: string;
  metricOrSignal: string;
  reason: string;
}

export interface StoryUpdateSuggestion {
  headline: string;
  summary: string;
  lessonHeadline: string;
  lessonBody: string;
}

export interface ChallengeResponse {
  updatedTitle: string;
  updatedClaim: string;
  updatedWhyItMatters: string;
  evidenceStrength: EvidenceStrength;
  limitationNote: string;
  revisionSummary: string;
  citations: Citation[];
  suggestedPlanAdjustment: PlanAdjustmentSuggestion | null;
  storyUpdate?: StoryUpdateSuggestion | null;
}

export interface WorkspaceState {
  datasetName: string;
  items: SourceItem[];
  excludePrivateFromAnalysis: boolean;
  analysis: AnalysisResult | null;
  chatMessages: ChatMessage[];
  plan: NextYearPlan | null;
  story: ShareableStory | null;
  challenges: ChallengeRecord[];
  theme: 'light' | 'dark';
  dirtyInsights: boolean;
  dirtyPlan: boolean;
  dirtyStory: boolean;
}
