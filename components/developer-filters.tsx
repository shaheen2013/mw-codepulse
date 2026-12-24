"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { monthName } from "@/lib/format";
import { RATINGS } from "@/lib/rating";
import type { Developer, Product } from "@/lib/types";

interface Props {
  developers: Developer[];
  products: Product[];
  /** Product ids by developer id. */
  worked: Record<string, string[]>;
  months: string[];
  selected: { developer: string; month: string; product: string; rating: string };
}

/** Every change opens the matching page straight away. */
export function DeveloperFilters({ developers, products, worked, months, selected }: Props) {
  const router = useRouter();
  const [loading, startTransition] = useTransition();

  function change(patch: Partial<Props["selected"]>) {
    const next = { ...selected, ...patch };
    // A product the newly chosen developer has not worked on would show nothing.
    if (patch.developer && patch.developer !== "all" && !worked[patch.developer]?.includes(next.product))
      next.product = "all";
    const { developer, ...rest } = next;
    const query = new URLSearchParams(Object.entries(rest).filter(([, value]) => value !== "all"));
    // "All developers" is the list page, which keeps the month and product.
    const path = developer === "all" ? "/developers" : `/developers/${encodeURIComponent(developer)}`;
    startTransition(() => router.replace(`${path}?${query}`, { scroll: false }));
  }

  const fields = [
    {
      key: "developer",
      label: "Developer",
      options: [["all", "All developers"], ...developers.map((d) => [d.id, d.name])],
    },
    {
      key: "month",
      label: "Month",
      options: [["all", "All months"], ...months.map((m) => [m, monthName(m)])],
    },
    {
      key: "product",
      label: "Product",
      options: [["all", "All products"], ...products
        .filter((p) => worked[selected.developer]?.includes(p.id))
        .map((p) => [p.id, p.name])],
    },
    {
      key: "rating",
      label: "Rating",
      options: [["all", "All ratings"], ...RATINGS.map((r) => [r, r])],
    },
  ] as const;

  return (
    <div className="filters" aria-busy={loading}>
      {fields.map(({ key, label, options }) => (
        <label className="field" key={key}>
          <span>{label}</span>
          <select value={selected[key]} onChange={(e) => change({ [key]: e.target.value })}>
            {options.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
