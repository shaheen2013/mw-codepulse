"use client";

import { useState } from "react";
import { AlertTable } from "@/components/alert-table";
import { Stats } from "@/components/ui";
import type { Product, SecurityAlertView, Severity } from "@/lib/types";

const SEVERITIES: Severity[] = ["Critical", "High", "Medium", "Low"];

interface Props {
  alerts: SecurityAlertView[];
  products: Product[];
}

export function AlertsView({ alerts, products }: Props) {
  const [product, setProduct] = useState("all");
  const [severity, setSeverity] = useState("all");

  const ofProduct = alerts.filter((a) => product === "all" || a.productId === product);
  const shown = ofProduct.filter((a) => severity === "all" || a.severity === severity);

  // The boxes summarise the chosen product. Low has one only when there is such an alert.
  const boxes = SEVERITIES.map((level) => ({
    label: level,
    count: ofProduct.filter((a) => a.severity === level).length,
  })).filter((box) => box.label !== "Low" || box.count > 0);

  return (
    <>
      <div className="filters">
        <label className="field">
          <span>Product</span>
          <select value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="all">All products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Severity</span>
          <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="all">All</option>
            {SEVERITIES.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </label>
      </div>

      <Stats
        items={boxes.map((box) => ({
          label: box.label,
          value: String(box.count),
          note: box.label === "Critical" && box.count ? "fix first" : undefined,
        }))}
      />

      <section className="card">
        <h2>Alert list</h2>
        {shown.length ? <AlertTable alerts={shown} /> : <p className="muted">No alerts.</p>}
      </section>
    </>
  );
}
