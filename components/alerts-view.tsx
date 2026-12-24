"use client";

import Link from "next/link";
import { useState } from "react";
import { SortableTable } from "@/components/sortable-table";
import { SeverityBadge, Stats } from "@/components/ui";
import { shortDate } from "@/lib/format";
import type { Product, SecurityAlertView, Severity } from "@/lib/types";

const SEVERITIES: Severity[] = ["Critical", "High", "Medium", "Low"];

// Plain words for readers who do not write code. They follow the scoring rules of the scheduled run.
const MEANING: Record<Severity, { when: string; risk: string }> = {
  Critical: { when: "Fix today", risk: "Anyone could take over accounts or read all data." },
  High: {
    when: "Fix this week",
    risk: "Data or access is exposed, such as a leaked secret or a missing permission check.",
  },
  Medium: { when: "Plan a fix", risk: "A weak spot, such as unsafe login or default settings." },
  Low: { when: "Minor", risk: "Small risk. Fix when convenient." },
};

interface Props {
  alerts: SecurityAlertView[];
  products: Product[];
  initialProduct: string;
}

export function AlertsView({ alerts, products, initialProduct }: Props) {
  const [product, setProduct] = useState(initialProduct);
  const [severity, setSeverity] = useState("all");

  const ofProduct = alerts.filter((a) => product === "all" || a.productId === product);
  const shown = ofProduct
    .filter((a) => severity === "all" || a.severity === severity)
    // Worst first, then newest.
    .sort(
      (a, b) =>
        SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) ||
        b.date.localeCompare(a.date),
    );

  const count = (level: Severity) => ofProduct.filter((a) => a.severity === level).length;
  const urgent = count("Critical") + count("High");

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

      <p className={urgent ? "card verdict urgent" : "card verdict"}>
        {ofProduct.length === 0
          ? "No open security problems."
          : `${ofProduct.length} open security ${ofProduct.length === 1 ? "problem" : "problems"}. ${
              urgent ? `${urgent} ${urgent === 1 ? "needs" : "need"} urgent action.` : "None is urgent."
            }`}
      </p>

      <Stats
        items={SEVERITIES.map((level) => ({
          label: level,
          value: String(count(level)),
          note: MEANING[level].when,
        }))}
      />

      {shown.length > 0 && (
        <div className="card">
          <SortableTable
            className="problems"
            columns={["Severity", "Problem", "Action", "Developer", "Product", "Found", "How to fix"]}
            rows={shown.map((alert) => ({
              key: alert.id,
              values: {
                // Worst first on the first click.
                Severity: SEVERITIES.indexOf(alert.severity),
                Problem: alert.issue,
                Action: SEVERITIES.indexOf(alert.severity),
                Developer: alert.developerName,
                Product: alert.productName,
                Found: alert.date,
                "How to fix": alert.fix,
              },
              row: (
                <tr>
                  <td className="title">
                    <SeverityBadge severity={alert.severity} />
                  </td>
                  <td data-label="Problem" className="wide">
                    <strong>{alert.issue}</strong>
                    <div className="muted small">{MEANING[alert.severity].risk}</div>
                  </td>
                  <td data-label="Action" className="nowrap">
                    <strong className={`when ${alert.severity.toLowerCase()}`}>
                      {MEANING[alert.severity].when}
                    </strong>
                  </td>
                  <td data-label="Developer" className="nowrap">
                    <Link href={`/developers/${encodeURIComponent(alert.developerId)}#alerts`}>
                      {alert.developerName}
                    </Link>
                  </td>
                  <td data-label="Product">{alert.productName}</td>
                  <td data-label="Found" className="nowrap">
                    {shortDate(alert.date)}
                  </td>
                  <td data-label="How to fix" className="wide">
                    {alert.fix}
                  </td>
                </tr>
              ),
            }))}
          />
        </div>
      )}
    </>
  );
}
