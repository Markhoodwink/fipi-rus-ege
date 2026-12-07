export function normalizeUserAnswer(
  rawAnswer: string,
  taskMeta?: { answerType?: string; optionCount?: number }
): string;

export function encodeAnswerForFipi(
  rawAnswer: string,
  task: { answerType?: string; fipiCheckPayload?: { mode?: string; optionCount?: number } }
): string;

export function formatDisplayAnswer(normalized: string, answerType?: string): string;
