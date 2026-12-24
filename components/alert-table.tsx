import { SeverityBadge } from "@/components/ui";
import { dayMonth, shortDate } from "@/lib/format";
import type { SecurityAlertView } from "@/lib/types";

export function AlertTable({ alerts }: { alerts: SecurityAlertView[] }) {
  // The year is only needed when the list covers more than one.
  const oneYear = new Set(alerts.map((a) => a.date.slice(0, 4))).size === 1;

  return (
    <table className="alerts">
      <thead>
        <tr>
          <th>Severity</th>
          <th>Issue</th>
          <th>Suggested fix (how to solve it)</th>
          <th>Product</th>
          <th>Developer</th>
          <th>Found</th>
        </tr>
      </thead>
      <tbody>
        {alerts.map((alert) => (
          <tr key={alert.id}>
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
        ))}
      </tbody>
    </table>
  );
}
