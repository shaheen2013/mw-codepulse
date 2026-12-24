import Link from "next/link";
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
export const RatingBadge = ({ rating }: { rating?: Rating }) =>
  rating ? <Badge tone={ratingTone[rating]}>{rating}</Badge> : <span className="muted">Not rated</span>;

export const AlertCount = ({ count }: { count: number }) => (
  <Badge tone={count ? "bad" : "good"}>{count}</Badge>
);

const severityTone: Record<Severity, Tone> = { Critical: "bad", High: "bad", Medium: "warn", Low: "good" };
export const SeverityBadge = ({ severity }: { severity: Severity }) => (
  <Badge tone={severityTone[severity]}>{severity}</Badge>
);

export function Stats({ items }: { items: { label: string; value: string; note?: string; href?: string }[] }) {
  return (
    <dl className="stats">
      {items.map((item) => (
        <div className={item.href ? "card stat link" : "card stat"} key={item.label}>
          <dt>{item.label}</dt>
          <dd>
            {item.href ? (
              // The link is stretched over the whole box in CSS.
              <Link className="row-link" href={item.href}>
                {item.value}
              </Link>
            ) : (
              item.value
            )}
          </dd>
          {item.note && <dd className="note">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
