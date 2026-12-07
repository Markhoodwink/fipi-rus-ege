import type {
  AttemptHistoryEvent,
  AttemptRecordV2,
  AttemptSource,
  DailyActivityEntry,
  ProgressPreferences,
  TaskProgressV2,
  UserProgressV2,
  VariantHistoryItem,
} from '@shared/progressMerge.js';
import type {
  AdaptiveLearningSummary,
  EgeMasteryItem,
  SmartSessionMode,
  StatusTier,
} from '@shared/adaptiveEngine.js';

export type {
  AdaptiveLearningSummary,
  AttemptHistoryEvent,
  AttemptSource,
  DailyActivityEntry,
  EgeMasteryItem,
  ProgressPreferences,
  SmartSessionMode,
  StatusTier,
  VariantHistoryItem,
};

export type AnswerType = 'short' | 'choice' | 'matching' | 'extended';

export type Ege22TaskFormat = 'new_2027' | 'legacy_text';
export type Ege22FormatFilter = 'all' | Ege22TaskFormat;

export interface Ege22FormatCounts {
  new_2027: number;
  legacy_text: number;
}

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
  taskFormat?: Ege22TaskFormat | null;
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
  hasVerifiedAnswer?: boolean;
  hasExplanation?: boolean;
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
  autoCheckableTasksCount?: number;
  unclassifiedCount: number;
  verifiedCacheCount: number;
  verifiedAnswersCount?: number;
  explanationsCount?: number;
  answerTypeCounts: Record<string, number>;
  ege22FormatCounts?: Ege22FormatCounts;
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
  source: 'fipi_live' | 'cache' | 'offline_cache' | 'self_check' | 'unavailable' | 'validation';
  normalizedAnswer?: string;
  hasCachedAnswer?: boolean;
  hasVerifiedAnswer?: boolean;
  explanation?: string | null;
  message: string;
}

export interface RevealCacheResponse {
  available: boolean;
  answer: string | null;
  acceptedAnswers?: string[];
  explanation?: string | null;
  source?: string | null;
  updatedAt?: string;
  message: string;
}

export interface VariantResponse {
  mode: 'full' | 'custom';
  seed: number;
  tasks: FipiTask[];
  missingNumbers: number[];
}

export type TaskStatus = TaskProgressV2['status'];
export type AttemptRecord = AttemptRecordV2;
export type TaskProgress = TaskProgressV2;
export type UserProgressStore = UserProgressV2;

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  targetScore: number;
  examDate: string | null;
  dailyGoal: number;
  createdAt: string;
}

export interface AuthResponse {
  user: UserProfile;
  progress: UserProgressStore;
  adaptive: AdaptiveLearningSummary;
}

export interface ProfileProgressResponse {
  progress: UserProgressStore;
  adaptive: AdaptiveLearningSummary;
  syncedAt?: string;
}

export interface SmartSessionTaskItem {
  task: FipiTask;
  bucket: string;
  reasonBadge: string;
  reasonDetail: string;
}

export interface SmartSessionResponse {
  mode: SmartSessionMode;
  title: string;
  description: string;
  items: SmartSessionTaskItem[];
  adaptive: AdaptiveLearningSummary;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline';

export type ActiveTab = 'plan' | 'bank' | 'variant' | 'mistakes' | 'stats';

export type SortMode =
  | 'ege_asc'
  | 'ege_desc'
  | 'bank_asc'
  | 'fipi_id_asc'
  | 'random'
  | 'unsolved_first'
  | 'mistakes_first';

export type StatusFilter = 'all' | 'unsolved' | 'correct' | 'mistake' | 'favorite';
