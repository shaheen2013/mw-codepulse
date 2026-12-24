export const SCORE_THRESHOLDS = { good: 8, poor: 6 };

export type Tone = "good" | "warn" | "bad";

export function scoreTone(score: number): Tone {
  const rounded = Number(score.toFixed(1));
  if (rounded >= SCORE_THRESHOLDS.good) return "good";
  return rounded < SCORE_THRESHOLDS.poor ? "bad" : "warn";
}
