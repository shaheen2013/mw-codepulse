// How much got done and how hard it was. The scheduled run judges it from the diffs,
// so a day saved without a rating has none: commit counts say too little.
export type Rating = "Good" | "Reasonable" | "Light";

export const RATINGS: Rating[] = ["Good", "Reasonable", "Light"];

const POINTS: Record<Rating, number> = { Good: 3, Reasonable: 2, Light: 1 };

/** The average of the rated days, to the nearest rating. Nothing if none is rated. */
export function overallRating(days: { rating?: Rating }[]): Rating | undefined {
  const points = days.flatMap((d) => (d.rating ? [POINTS[d.rating]] : []));
  if (points.length === 0) return undefined;
  const average = Math.round(points.reduce((a, b) => a + b, 0) / points.length);
  return RATINGS.find((r) => POINTS[r] === average);
}

/** Where a rating sorts: Light, Reasonable, Good, then unrated. */
export const ratingRank = (rating?: Rating) =>
  rating ? { Light: 1, Reasonable: 2, Good: 3 }[rating] : 4;
