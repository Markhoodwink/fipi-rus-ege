export type StatusTier = 'critical' | 'needs_work' | 'untested' | 'mastered';

export type ForecastConfidence = 'none' | 'low' | 'medium' | 'high';

export const STATUS_TIER_LABELS: Record<StatusTier, string>;

export interface EgeMasteryItem {
  egeNumber: number;
  shortTitle: string;
  fullTitle: string;
  section: string;
  egePrimaryWeight: number;
  attempts: number;
  correct: number;
  wrong: number;
  uniqueSolved: number;
  uniqueCorrect: number;
  activeMistakes: number;
  consecutiveWrong: number;
  accuracy: number | null;
  recentAccuracy: number | null;
  lastAttemptAt: string | null;
  daysSinceLastPractice: number | null;
  masteryScore: number;
  priorityScore: number;
  statusTier: StatusTier;
  statusLabel: string;
}

export interface WeakKesTopic {
  code: string;
  theme: string;
  attempts: number;
  correct: number;
  wrong: number;
  accuracy: number;
  errorImpact: number;
  egeNumbers: number[];
}

export interface ScoreBooster {
  egeNumber: number;
  shortTitle: string;
  statusTier: StatusTier;
  priorityScore: number;
  potentialPrimaryGain: number;
  estimatedSecondaryGain: number;
  egePrimaryWeight: number;
}

export interface StudyRecommendation {
  id: string;
  type: 'ege_number' | 'kes_topic';
  egeNumber: number | null;
  kesTheme: string | null;
  title: string;
  statusTier: StatusTier;
  statusLabel: string;
  priorityScore: number;
  accuracy: number | null;
  masteryScore: number;
  activeMistakes: number;
  daysSinceLastPractice: number | null;
  maxScore: number;
  reason: string;
  action: {
    kind: 'smart_drill' | 'filter_bank';
    egeNumbers?: number[];
    theme?: string;
    label: string;
  };
}

export interface DailyHeatmapDay {
  date: string;
  solved: number;
  correct: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ActivitySummary {
  todayKey: string;
  solvedToday: number;
  correctToday: number;
  dailyGoal: number;
  dailyProgressPct: number;
  currentDayStreak: number;
  bestDayStreak: number;
  answerStreak: number;
  bestAnswerStreak: number;
  last30Days: DailyHeatmapDay[];
}

export interface AdaptiveLearningSummary {
  evaluatedAt: string;
  needsDiagnostic: boolean;
  recommendedMode: 'diagnostic' | 'optimal';
  overview: {
    totalSolvedUnique: number;
    testedNumbersCount: number;
    masteredCount: number;
    needsWorkCount: number;
    criticalCount: number;
    untestedCount: number;
    activeMistakesTotal: number;
  };
  forecast: {
    projectedPrimary: number;
    maxPrimary: number;
    projectedSecondary: number;
    targetScore: number;
    gapToTarget: number;
    examDate: string | null;
    daysUntilExam: number | null;
    topScoreBoosters: ScoreBooster[];
    studiedNumbersCount: number;
    forecastConfidence: ForecastConfidence;
    studiedAccuracyPct: number | null;
    confirmedPrimaryScore: number;
    confirmedSecondaryScore: number;
    estimatedPrimaryScore: number;
    estimatedSecondaryScore: number;
    estimatedGapToTarget: number;
    forecastLabel: string;
  };
  activity: ActivitySummary;
  masteryByNumber: EgeMasteryItem[];
  weakKesTopics: WeakKesTopic[];
  recommendations: StudyRecommendation[];
}

export type SmartSessionMode = 'optimal' | 'diagnostic' | 'weak_spots' | 'spaced_review';

export interface SmartSessionItem<TTask = unknown> {
  task: TTask;
  bucket: string;
  reasonBadge: string;
  reasonDetail: string;
}

export interface SmartSessionResult<TTask = unknown> {
  mode: SmartSessionMode;
  title: string;
  description: string;
  items: SmartSessionItem<TTask>[];
  learningState: AdaptiveLearningSummary;
}

export function evaluateLearningState(
  rawProgress: unknown,
  options?: {
    targetScore?: number;
    dailyGoal?: number;
    examDate?: string | null;
    now?: Date | string;
    taskIndex?: Map<string, unknown> | Record<string, unknown> | ((id: string) => unknown);
  }
): AdaptiveLearningSummary;

export function selectSmartSessionTasks<TTask = unknown>(
  allTasks: TTask[],
  rawProgress: unknown,
  options?: {
    mode?: SmartSessionMode;
    count?: number;
    egeNumbers?: number[];
    theme?: string;
    format22?: 'all' | 'new_2027' | 'legacy_text';
    now?: Date | string;
    seed?: number;
    targetScore?: number;
    dailyGoal?: number;
  }
): SmartSessionResult<TTask>;
