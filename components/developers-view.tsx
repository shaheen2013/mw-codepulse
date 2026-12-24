"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SortableTable } from "@/components/sortable-table";
import { RatingBadge } from "@/components/ui";
import { initials, monthName } from "@/lib/format";
import { ratingRank, RATINGS } from "@/lib/rating";
import type { DeveloperSummary, Product } from "@/lib/types";

interface Props {
  developers: DeveloperSummary[];
  products: Product[];
  months: string[];
  month: string;
  product: string;
}

export function DevelopersView({ developers, products, months, month, product }: Props) {
  const router = useRouter();
  const [loading, startTransition] = useTransition();
  const [search, setSearch] = useState("");

  const term = search.trim().toLowerCase();
  const shown = developers.filter((d) => d.developer.name.toLowerCase().includes(term));

  // The developer's page opens with the same month and product.
  const chosen = new URLSearchParams({ month, ...(product === "all" ? {} : { product }) });

  function load(next: { month: string; product: string }) {
    startTransition(() => router.replace(`/developers?${new URLSearchParams(next)}`, { scroll: false }));
  }

  return (
    <>
      <div className="filters">
        <label className="field">
          <span>Month</span>
          <select value={month} onChange={(e) => load({ month: e.target.value, product })}>
            {months.map((value) => (
              <option key={value} value={value}>
                {monthName(value)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Product</span>
          <select value={product} onChange={(e) => load({ month, product: e.target.value })}>
            <option value="all">All products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <input
          type="search"
          className="field search"
          placeholder="Search developer"
          aria-label="Search developer"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <section className="card" aria-busy={loading}>
        <h2>
          {shown.length} {shown.length === 1 ? "developer" : "developers"}
        </h2>
        <p className="muted small">
          {RATINGS.toReversed()
            .map((r) => `${shown.filter((d) => d.rating === r).length} ${r}`)
            .join(", ")}
        </p>
        {shown.length ? (
          <SortableTable
            columns={["Developer", "Product", "Rating"]}
            rows={shown.map((row) => ({
              key: row.developer.id,
              values: {
                Developer: row.developer.name,
                Product: row.products.map((p) => p.name).join(", "),
                Rating: ratingRank(row.rating),
              },
              row: (
                <tr className="clickable">
                  <td className="title">
                    {/* The link is stretched over the whole row in CSS. */}
                    <Link
                      className="person row-link"
                      href={`/developers/${encodeURIComponent(row.developer.id)}?${chosen}`}
                    >
                      <span className="avatar" aria-hidden>
                        {initials(row.developer.name)}
                      </span>
                      {row.developer.name}
                    </Link>
                  </td>
                  <td data-label="Product">{row.products.map((p) => p.name).join(", ")}</td>
                  <td data-label="Rating">
                    <RatingBadge rating={row.rating} why={row.why} />
                  </td>
                </tr>
              ),
            }))}
          />
        ) : (
          <p className="muted">No developer matches.</p>
        )}
      </section>
    </>
  );
}
