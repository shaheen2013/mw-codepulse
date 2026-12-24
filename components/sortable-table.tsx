"use client";

import { Fragment, useState } from "react";

export interface SortableRow {
  key: string;
  /** The numbers to sort by, by column heading. */
  values: Record<string, number>;
  row: React.ReactNode;
}

/** A table whose number columns sort when their heading is clicked: low to high, then high to low. */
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
    ? [...rows].sort((a, b) => (a.values[sort.column] - b.values[sort.column]) * (sort.up ? 1 : -1))
    : rows;

  return (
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
  );
}
