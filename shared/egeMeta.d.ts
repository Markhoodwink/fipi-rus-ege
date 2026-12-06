export const FIPI_PROJ_ID: string;
export const FIPI_BANK_URL: string;

export interface EgeTaskMeta {
  number: number;
  shortTitle: string;
  fullTitle: string;
  section: string;
  maxScore: number;
  answerFormat: string;
  answerHint: string;
}

export interface EgePresetGroup {
  id: string;
  label: string;
  numbers: number[];
}

export interface EssayCriterion {
  code: string;
  title: string;
  max: number;
}

export const EGE_TASKS_META: EgeTaskMeta[];
export const EGE_META_BY_NUMBER: Record<number, EgeTaskMeta>;
export const EGE_PRESET_GROUPS: EgePresetGroup[];
export const ESSAY_CHECKLIST: EssayCriterion[];
export const PRIMARY_TO_TEST_SCORE: number[];
export function primaryToTestScore(primary: number): number;
