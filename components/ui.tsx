import { RatingTip } from "@/components/rating-tip";
import type { Why } from "@/lib/types";
import type { Rating } from "@/lib/rating";
import { scoreTone, type Tone } from "@/lib/scores";
import type { Severity } from "@/lib/types";

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      {subtitle && <p className="muted">{subtitle}</p>}
    </header>
  );
}

export function Badge({ tone, children }: { tone: Tone | "info" | "none"; children: React.ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export const Score = ({ value }: { value: number }) => (
  <Badge tone={scoreTone(value)}>{value.toFixed(1)}</Badge>
);

const ratingTone = { Good: "good", Reasonable: "info", Light: "warn" } as const;
const ratingBadge = (rating?: Rating) =>
  rating ? <Badge tone={ratingTone[rating]}>{rating}</Badge> : <span className="muted">Not rated</span>;

/** With `why`, the badge explains itself on hover. */
export const RatingBadge = ({ rating, why }: { rating?: Rating; why?: Why }) =>
  why ? <RatingTip why={why}>{ratingBadge(rating)}</RatingTip> : ratingBadge(rating);

export const AlertCount = ({ count }: { count: number }) => (
  <Badge tone={count ? "bad" : "good"}>{count}</Badge>
);

const severityTone: Record<Severity, Tone> = { Critical: "bad", High: "bad", Medium: "warn", Low: "good" };
export const SeverityBadge = ({ severity }: { severity: Severity }) => (
  <Badge tone={severityTone[severity]}>{severity}</Badge>
);

export function Stats({ items }: { items: { label: string; value: string; note?: string }[] }) {
  return (
    <dl className="stats">
      {items.map((item) => (
        <div className="card stat" key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
          {item.note && <dd className="note">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
