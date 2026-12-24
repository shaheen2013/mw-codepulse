"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { monthName } from "@/lib/format";
import { RATINGS } from "@/lib/rating";
import type { Developer, Product, Report, ReportMode } from "@/lib/types";

interface Values {
  mode: ReportMode;
  date: string;
  month: string;
  product: string;
  developer: string;
  rating: string;
}

interface Props {
  products: Product[];
  developers: Developer[];
  /** Product ids by developer id. */
  worked: Record<string, string[]>;
  months: string[];
  /** The values the report on screen was loaded with. */
  applied: Values;
  report: Report | null;
  subtitle: string;
  isSample: boolean;
}

export function ReportFilters({ products, developers, worked, months, applied, report, subtitle, isSample }: Props) {
  const router = useRouter();
  const [loading, startTransition] = useTransition();
  const [downloading, setDownloading] = useState(false);
  const [values, setValues] = useState(applied);

  // Follow the URL when it changes some other way, such as the back button.
  const appliedKey = Object.values(applied).join();
  const [seenKey, setSeenKey] = useState(appliedKey);
  if (appliedKey !== seenKey) {
    setSeenKey(appliedKey);
    setValues(applied);
  }

  /** Every change loads the matching data straight away. */
  function change(patch: Partial<Values>) {
    const next = { ...values, ...patch };
    // A product the newly chosen developer has not worked on would show nothing.
    if (patch.developer && patch.developer !== "all" && !worked[patch.developer]?.includes(next.product))
      next.product = "all";
    setValues(next);
    // A date that is still being typed has a year such as 0002.
    if (next.mode === "daily" && !(next.date >= "2000-01-01")) return;
    const query = new URLSearchParams({
      mode: next.mode,
      ...(next.mode === "daily" ? { date: next.date } : { month: next.month }),
      product: next.product,
      ...(next.developer === "all" ? {} : { developer: next.developer }),
      ...(next.rating === "all" ? {} : { rating: next.rating }),
    });
    startTransition(() => router.replace(`/?${query}`, { scroll: false }));
  }

  async function download() {
    if (!report) return;
    setDownloading(true);
    try {
      // Loaded on demand to keep the page light.
      const { downloadReportPdf } = await import("@/lib/report-pdf");
      const period = applied.mode === "daily" ? applied.date : applied.month;
      downloadReportPdf(report, isSample ? `${subtitle} (Sample data)` : subtitle, `report-${applied.developer === "all" ? applied.product : applied.developer}-${period}${applied.rating === "all" ? "" : `-${applied.rating.toLowerCase()}`}.pdf`);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="filters">
      <fieldset className="switch">
        <legend className="sr-only">Report type</legend>
        {(["daily", "monthly"] as const).map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="mode"
              value={value}
              checked={values.mode === value}
              onChange={() => change({ mode: value })}
            />
            <span>{value === "daily" ? "Daily" : "Monthly"}</span>
          </label>
        ))}
      </fieldset>

      {values.mode === "daily" ? (
        <label className="field">
          <span>Date</span>
          <input type="date" value={values.date} onChange={(e) => change({ date: e.target.value })} />
        </label>
      ) : (
        <label className="field">
          <span>Month</span>
          <select value={values.month} onChange={(e) => change({ month: e.target.value })}>
            {months.map((value) => (
              <option key={value} value={value}>
                {monthName(value)}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="field">
        <span>Product</span>
        <select
          name="product"
          value={values.product}
          onChange={(e) => change({ product: e.target.value })}
        >
          <option value="all">All products</option>
          {products
            .filter((p) => values.developer === "all" || worked[values.developer]?.includes(p.id))
            .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Developer</span>
        <select
          name="developer"
          value={values.developer}
          onChange={(e) => change({ developer: e.target.value })}
        >
          <option value="all">All developers</option>
          {developers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Rating</span>
        <select name="rating" value={values.rating} onChange={(e) => change({ rating: e.target.value })}>
          <option value="all">All ratings</option>
          {RATINGS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        className="button"
        onClick={download}
        disabled={!report || loading || downloading}
      >
        Import
      </button>
    </div>
  );
}
