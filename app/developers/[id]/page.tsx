import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTable } from "@/components/alert-table";
import { PageHeader, Score, Stats } from "@/components/ui";
import { getDeveloper } from "@/lib/data";
import { dateRange, shortDate } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/developers/[id]">): Promise<Metadata> {
  const detail = await getDeveloper(decodeURIComponent((await params).id));
  return { title: `${detail?.developer.name ?? "Developer not found"} · MW CodePulse` };
}

export default async function Page({ params }: PageProps<"/developers/[id]">) {
  const detail = await getDeveloper(decodeURIComponent((await params).id));
  if (!detail) notFound();

  return (
    <>
      <Link className="back" href="/developers">
        ← All developers
      </Link>
      <PageHeader
        title={detail.developer.name}
        subtitle={[dateRange(detail.from, detail.to), ...(detail.developer.emails ?? [])].join(" · ")}
      />
      <Stats
        items={[
          { label: "Commits", value: String(detail.commits) },
          { label: "Code quality", value: `${detail.quality.toFixed(1)} / 10` },
          { label: "Security score", value: `${detail.security.toFixed(1)} / 10` },
          { label: "Security alerts", value: String(detail.alerts) },
        ]}
      />

      <section className="card">
        <h2>By product</h2>
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Commits</th>
              <th>Work done</th>
              <th>Quality</th>
              <th>Security</th>
            </tr>
          </thead>
          <tbody>
            {detail.byProduct.map((row) => (
              <tr key={row.product.id}>
                <td className="title">{row.product.name}</td>
                <td data-label="Commits">{row.commits}</td>
                <td data-label="Work done" className="wide">
                  {row.work}
                </td>
                <td data-label="Quality">
                  <Score value={row.quality} />
                </td>
                <td data-label="Security">
                  <Score value={row.security} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>Security alerts</h2>
        {detail.securityAlerts.length ? (
          <AlertTable alerts={detail.securityAlerts} />
        ) : (
          <p className="muted">No alerts.</p>
        )}
      </section>

      <section className="card">
        <h2>Daily activity</h2>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Product</th>
              <th>Commits</th>
              <th>Work done</th>
            </tr>
          </thead>
          <tbody>
            {detail.days.map((day) => (
              <tr key={`${day.date}-${day.productId}`}>
                <td className="title">{shortDate(day.date)}</td>
                <td data-label="Product">{day.productName}</td>
                <td data-label="Commits">{day.commits}</td>
                <td data-label="Work done" className="wide">
                  {day.work}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
