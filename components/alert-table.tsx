import { SortableTable } from "@/components/sortable-table";
import { SeverityBadge } from "@/components/ui";
import { dayMonth, shortDate } from "@/lib/format";
import type { SecurityAlertView, Severity } from "@/lib/types";

const SEVERITIES: Severity[] = ["Critical", "High", "Medium", "Low"];

export function AlertTable({ alerts }: { alerts: SecurityAlertView[] }) {
  // The year is only needed when the list covers more than one.
  const oneYear = new Set(alerts.map((a) => a.date.slice(0, 4))).size === 1;

  return (
    <SortableTable
      className="alerts"
      columns={["Severity", "Issue", "Suggested fix (how to solve it)", "Product", "Developer", "Found"]}
      rows={alerts.map((alert) => ({
        key: alert.id,
        values: {
          Severity: SEVERITIES.indexOf(alert.severity),
          Issue: alert.issue,
          "Suggested fix (how to solve it)": alert.fix,
          Product: alert.productName,
          Developer: alert.developerName,
          Found: alert.date,
        },
        row: (
          <tr>
            <td className="title">
              <SeverityBadge severity={alert.severity} />
            </td>
            <td data-label="Issue" className="wide issue">
              {alert.issue}
            </td>
            <td data-label="Suggested fix" className="wide">
              {alert.fix}
            </td>
            <td data-label="Product">{alert.productName}</td>
            <td data-label="Developer">{alert.developerName}</td>
            <td data-label="Found" className="nowrap">
              {oneYear ? dayMonth(alert.date) : shortDate(alert.date)}
            </td>
          </tr>
        ),
      }))}
    />
  );
}
