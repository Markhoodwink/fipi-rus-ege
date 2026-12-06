/**
 * Ориентировочная шкала перевода первичных баллов ЕГЭ по русскому языку (0–50) в тестовые (0–100)
 * по официальной шкале ФИПИ 2025/2026.
 */
const PRIMARY_TO_TEST_SCORE: number[] = [
  0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 32, 34, 36, 38, 40, 42, 43, 45, 46, 48, 49, 51, 52, 54,
  55, 57, 58, 60, 61, 63, 64, 66, 67, 69, 70, 72, 73, 75, 77, 78, 81, 83, 86, 89, 91, 94, 97, 97,
  100, 100,
];

export function primaryToTestScore(primary: number): number {
  const clamped = Math.max(0, Math.min(PRIMARY_TO_TEST_SCORE.length - 1, Math.round(primary)));
  return PRIMARY_TO_TEST_SCORE[clamped] ?? 0;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatRussianDate(isoString: string | null): string {
  if (!isoString) return 'дата не указана';
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}
