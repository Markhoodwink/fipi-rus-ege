export const PROGRESS_SCHEMA_VERSION: 2;
export const MAX_ATTEMPT_HISTORY: number;
export const MAX_VARIANT_HISTORY: number;
export const MIN_DAILY_GOAL: number;
export const MAX_DAILY_GOAL: number;
export const DAILY_GOAL_ERROR_MESSAGE: string;

export function parseValidDailyGoal(raw: unknown): number | null;

export function toDateKey(input?: Date | string | number): string;
export function isCorrectStatus(status?: string | null): boolean;
export function isWrongStatus(status?: string | null): boolean;
export function clampInt(value: unknown, min: number, max: number, fallback: number): number;
export function normalizeExamDate(raw: unknown): string | null;

export interface ProgressPreferences {
  targetScore: number;
  examDate: string | null;
  dailyGoal: number;
}

export interface AttemptRecordV2 {
  answer: string;
  correct: boolean | null;
  at: string;
}

export interface TaskProgressV2 {
  fipiId: string;
  egeNumber: number | null;
  status: 'unsolved' | 'correct' | 'wrong' | 'mistake' | 'self_checked';
  attempts: AttemptRecordV2[];
  attemptsCount: number;
  correctCount: number;
  wrongCount: number;
  lastAttemptAt: string | null;
  lastCorrectAt: string | null;
  lastAnswer?: string;
  selfScore?: number;
  bookmarked: boolean;
  note: string;
  updatedAt: string;
}

export type AttemptSource = 'bank' | 'smart' | 'variant' | 'mistakes';

export interface AttemptHistoryEvent {
  fipiId: string;
  egeNumber: number | null;
  kesCodes: string[];
  themes: string[];
  correct: boolean;
  timestamp: string;
  source: AttemptSource;
}

export interface VariantHistoryItem {
  id: string;
  completedAt: string;
  mode: 'full' | 'custom' | 'smart' | 'diagnostic';
  primaryScore: number;
  secondaryScore: number | null;
  totalTasks: number;
  correctCount: number;
  durationSec: number;
  perEgeBreakdown: Record<string, { total: number; correct: number }>;
}

export interface DailyActivityEntry {
  solved: number;
  correct: number;
}

export interface UserProgressV2 {
  schemaVersion: 2;
  theme: 'light' | 'dark';
  streak: number;
  bestStreak: number;
  preferences: ProgressPreferences;
  favorites: string[];
  notes: Record<string, string>;
  tasks: Record<string, TaskProgressV2>;
  attemptHistory: AttemptHistoryEvent[];
  variantHistory: VariantHistoryItem[];
  dailyActivity: Record<string, DailyActivityEntry>;
  updatedAt: string;
}

export function createDefaultProgressV2(): UserProgressV2;
export function normalizeProgressV2(
  raw: unknown,
  options?: { canonicalMode?: 'client' | 'server' }
): UserProgressV2;
export function mergeProgressV2(
  baseRaw: unknown,
  incomingRaw: unknown,
  options?: { canonicalMode?: 'client' | 'server'; unionBookmarks?: boolean }
): UserProgressV2;
