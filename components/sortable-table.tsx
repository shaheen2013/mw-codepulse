"use client";

import { Fragment, useState } from "react";

export interface SortableRow {
  key: string;
  /** What each column sorts by, under its heading. */
  values: Record<string, number | string>;
  row: React.ReactNode;
}

const compare = (a: number | string, b: number | string) =>
  typeof a === "number" && typeof b === "number"
    ? a - b
    : String(a).localeCompare(String(b), "en", { numeric: true });

/** A table that sorts when a heading is clicked: low to high (A to Z), then the reverse. */
export function SortableTable({
  columns,
  rows,
  widths,
  className,
}: {
  columns: string[];
  rows: SortableRow[];
  /** Column widths in percent. */
  widths?: number[];
  className?: string;
}) {
  const [sort, setSort] = useState<{ column: string; up: boolean }>();

  // Until a heading is clicked, the rows stay in the order they were given.
  const shown = sort
    ? [...rows].sort((a, b) => compare(a.values[sort.column], b.values[sort.column]) * (sort.up ? 1 : -1))
    : rows;

  const sortable = columns.filter((column) => rows.some((r) => column in r.values));

  return (
    <>
      {/* A phone hides the headings, so it sorts from this list. The matrix keeps its headings. */}
      {rows.length > 1 && className !== "matrix" && (
        <label className="field sort-list">
          <span>Sort by</span>
          <select
            value={sort ? `${sort.up ? "up" : "down"}:${sort.column}` : ""}
            onChange={(e) => {
              const [way, ...column] = e.target.value.split(":");
              setSort(way ? { column: column.join(":"), up: way === "up" } : undefined);
            }}
          >
            <option value="">Default</option>
            {sortable.flatMap((column) => [
              <option key={`up ${column}`} value={`up:${column}`}>
                {column} ▲
              </option>,
              <option key={`down ${column}`} value={`down:${column}`}>
                {column} ▼
              </option>,
            ])}
          </select>
        </label>
      )}
    <table className={className}>
      {widths && (
        <colgroup>
          {widths.map((width, i) => (
            <col key={i} style={{ width: `${width}%` }} />
          ))}
        </colgroup>
      )}
      <thead>
        <tr>
          {columns.map((column) => {
            if (!rows.some((r) => column in r.values)) return <th key={column}>{column}</th>;
            const active = sort?.column === column;
            return (
              <th key={column} aria-sort={active ? (sort.up ? "ascending" : "descending") : "none"}>
                <button
                  type="button"
                  className="sort"
                  onClick={() => setSort({ column, up: active ? !sort.up : true })}
                >
                  {column} <span aria-hidden>{active ? (sort.up ? "▲" : "▼") : "↕"}</span>
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {shown.map((r) => (
          <Fragment key={r.key}>{r.row}</Fragment>
        ))}
      </tbody>
    </table>
    </>
  );
}
