"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { AlertCount, RatingBadge, Score } from "@/components/ui";
import { dayMonth, initials, monthName } from "@/lib/format";
import type { DeveloperOverview, Product } from "@/lib/types";

interface Props {
  developers: DeveloperOverview[];
  products: Product[];
  months: string[];
  month: string;
  product: string;
}

export function DevelopersView({ developers, products, months, month, product }: Props) {
  const router = useRouter();
  const [loading, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const panel = useRef<HTMLElement>(null);

  const term = search.trim().toLowerCase();
  const shown = developers.filter((d) => d.developer.name.toLowerCase().includes(term));
  const selected = shown.find((d) => d.developer.id === selectedId) ?? shown[0];

  function load(next: { month: string; product: string }) {
    startTransition(() => router.replace(`/developers?${new URLSearchParams(next)}`, { scroll: false }));
  }

  function select(id: string) {
    setSelectedId(id);
    // On narrow screens the details are below the list.
    if (window.matchMedia("(max-width: 1400px)").matches)
      requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth" }));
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

      <div className="split" aria-busy={loading}>
        <section className="card">
          <h2>
            {shown.length} {shown.length === 1 ? "developer" : "developers"}
          </h2>
          {shown.length ? (
            <table>
              <thead>
                <tr>
                  <th>Developer</th>
                  <th>Product</th>
                  <th>Commits</th>
                  <th>Quality</th>
                  <th>Security</th>
                  <th>Alerts</th>
                  <th>Rating</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr
                    key={row.developer.id}
                    className={row === selected ? "clickable selected" : "clickable"}
                  >
                    <td className="title">
                      {/* The button is stretched over the whole row in CSS. */}
                      <button
                        type="button"
                        className="person row-link"
                        aria-pressed={row === selected}
                        onClick={() => select(row.developer.id)}
                      >
                        <span className="avatar" aria-hidden>
                          {initials(row.developer.name)}
                        </span>
                        {row.developer.name}
                      </button>
                    </td>
                    <td data-label="Product">{row.products.map((p) => p.name).join(", ")}</td>
                    <td data-label="Commits">{row.commits}</td>
                    <td data-label="Quality">
                      <Score value={row.quality} />
                    </td>
                    <td data-label="Security">
                      <Score value={row.security} />
                    </td>
                    <td data-label="Alerts">
                      <AlertCount count={row.alerts} />
                    </td>
                    <td data-label="Rating">
                      <RatingBadge rating={row.rating} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">No developer matches.</p>
          )}
        </section>

        {selected && <Details developer={selected} month={month} ref={panel} />}
      </div>
    </>
  );
}

function Details({
  developer: { developer, quality, security, weeks, recent },
  month,
  ref,
}: {
  developer: DeveloperOverview;
  month: string;
  ref: React.Ref<HTMLElement>;
}) {
  const max = Math.max(...weeks.map((w) => w.commits), 1);

  return (
    <aside className="card details" ref={ref} aria-live="polite">
      <h2>{developer.name}</h2>
      {developer.emails?.map((email) => (
        <p key={email} className="email muted">
          <a href={`mailto:${email}`}>{email}</a>
        </p>
      ))}
      {developer.note && <p className="muted small">{developer.note}</p>}
      <p className="scores">
        Quality <Score value={quality} /> Security <Score value={security} />
      </p>

      <h3 className="muted small">Commits by week</h3>
      <ol className="bars">
        {weeks.map((week) => (
          <li key={week.label} title={`Days ${week.label}: ${week.commits} commits`}>
            <div>
              <span>{week.commits}</span>
              {/* 80% leaves room for the number above the tallest bar. */}
              <i style={{ height: `${(week.commits / max) * 80}%` }} />
            </div>
            <small className="muted">{week.label}</small>
          </li>
        ))}
      </ol>

      <h2>Recent work</h2>
      <table className="recent">
        <thead>
          <tr>
            <th>Date</th>
            <th>Work</th>
          </tr>
        </thead>
        <tbody>
          {recent.map((day) => (
            <tr key={day.date}>
              <td className="title">{dayMonth(day.date)}</td>
              <td data-label="Work" className="wide">
                {day.work}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Link className="back" href={`/developers/${developer.id}`}>
        Full details →
      </Link>
      <Link className="back" href={`/?mode=monthly&month=${month}&developer=${developer.id}`}>
        Monthly report →
      </Link>
    </aside>
  );
}
