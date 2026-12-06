export type AnswerType = 'short' | 'choice' | 'matching' | 'extended';

export interface TaskOption {
  number: number;
  html: string;
}

export interface MatchingSlot {
  label: string;
  choices: string[];
}

export interface FipiTask {
  id: string;
  fipiId: string;
  egeNumber: number | null;
  egeTitle: string | null;
  kesCodes: string[];
  themes: string[];
  rawAnswerType: string;
  answerType: AnswerType;
  hint: string;
  html: string;
  options: TaskOption[];
  matchingSlots: MatchingSlot[];
  sourceTextHtml: string | null;
  groupId: string | null;
  hasSourceText: boolean;
  plainTextPreview: string;
  bankOrder: number;
  canAutoCheck: boolean;
  hasCachedAnswer: boolean;
}

export interface EgeDirectoryItem {
  number: number;
  shortTitle: string;
  fullTitle: string;
  section: string;
  maxScore: number;
  answerFormat: string;
  answerHint: string;
  count: number;
}

export interface PresetGroup {
  id: string;
  label: string;
  numbers: number[];
}

export interface ThemeSummary {
  name: string;
  count: number;
}

export interface MetaResponse {
  scrapedAt: string | null;
  sourceUrl: string;
  totalTasks: number;
  unclassifiedCount: number;
  verifiedCacheCount: number;
  answerTypeCounts: Record<string, number>;
  egeDirectory: EgeDirectoryItem[];
  presetGroups: PresetGroup[];
  themes: ThemeSummary[];
}

export interface TasksResponse {
  items: FipiTask[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CheckAnswerResponse {
  correct: boolean | null;
  source: 'fipi_live' | 'cache' | 'self_check' | 'unavailable' | 'validation';
  normalizedAnswer?: string;
  hasCachedAnswer?: boolean;
  message: string;
}

export interface RevealCacheResponse {
  available: boolean;
  answer: string | null;
  updatedAt?: string;
  message: string;
}

export interface VariantResponse {
  mode: 'full' | 'custom';
  seed: number;
  tasks: FipiTask[];
  missingNumbers: number[];
}

export type TaskStatus = 'unsolved' | 'correct' | 'mistake';

export interface AttemptRecord {
  answer: string;
  correct: boolean | null;
  at: string;
}

export interface TaskProgress {
  fipiId: string;
  egeNumber: number | null;
  status: TaskStatus;
  attempts: AttemptRecord[];
  lastAnswer?: string;
  selfScore?: number;
  updatedAt: string;
}

export interface UserProgressStore {
  schemaVersion: 1;
  theme: 'light' | 'dark';
  streak: number;
  bestStreak: number;
  favorites: string[];
  notes: Record<string, string>;
  tasks: Record<string, TaskProgress>;
}

export type ActiveTab = 'bank' | 'variant' | 'mistakes' | 'stats';

export type SortMode =
  | 'ege_asc'
  | 'ege_desc'
  | 'bank_asc'
  | 'fipi_id_asc'
  | 'random'
  | 'unsolved_first'
  | 'mistakes_first';

export type StatusFilter = 'all' | 'unsolved' | 'correct' | 'mistake' | 'favorite';
