import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AlertTable } from "@/components/alert-table";
import { DeveloperFilters } from "@/components/developer-filters";
import { SortableTable } from "@/components/sortable-table";
import { PageHeader, RatingBadge, Score, Stats } from "@/components/ui";
import { getDeveloper, getDeveloperProducts, getDevelopers, getPeriods, getProducts } from "@/lib/data";
import { dateRange, shortDate, spanMinutes, timeSpan } from "@/lib/format";
import { ratingRank, RATINGS } from "@/lib/rating";

export async function generateMetadata({ params }: PageProps<"/developers/[id]">): Promise<Metadata> {
  const detail = await getDeveloper(decodeURIComponent((await params).id));
  return { title: `${detail?.developer.name ?? "Developer not found"} · MW CodePulse` };
}

export default async function Page({ params, searchParams }: PageProps<"/developers/[id]">) {
  const id = decodeURIComponent((await params).id);
  const query = await searchParams;
  const [developers, worked, products, { months }] = await Promise.all([
    getDevelopers(),
    getDeveloperProducts(),
    getProducts(),
    getPeriods(),
  ]);
  const month = months.find((m) => m === query.month);
  const product = products.find((p) => p.id === query.product);
  const rating = RATINGS.find((r) => r === query.rating);

  const detail = await getDeveloper(id, { month, productId: product?.id, rating });
  if (!detail) notFound();
  const found = detail.days.length > 0;

  return (
    <>
      <PageHeader
        title={detail.developer.name}
        subtitle={[
          found ? dateRange(detail.from, detail.to) : "No work for this selection",
          ...(detail.developer.emails ?? []),
        ].join(" · ")}
      />
      <DeveloperFilters
        developers={developers}
        products={products}
        worked={worked}
        months={months}
        selected={{
          developer: id,
          month: month ?? "all",
          product: product?.id ?? "all",
          rating: rating ?? "all",
        }}
      />
      <Stats
        items={[
          { label: "Commits", value: String(detail.commits) },
          { label: "Code quality", value: found ? `${detail.quality.toFixed(1)} / 10` : "—" },
          { label: "Security score", value: found ? `${detail.security.toFixed(1)} / 10` : "—" },
          { label: "Security alerts", value: String(detail.alerts) },
        ]}
      />

      <section className="card">
        <h2>By product</h2>
        <SortableTable
          columns={["Product", "Commits", "Work done", "Quality", "Security"]}
          rows={detail.byProduct.map((row) => ({
            key: String(row.product.id),
            values: {
              Product: row.product.name,
              "Work done": row.work,
              Commits: row.commits,
              Quality: row.quality,
              Security: row.security,
            },
            row: (
              <tr>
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
            ),
          }))}
        />
      </section>

      <section className="card" id="alerts">
        <h2>Security alerts</h2>
        {detail.securityAlerts.length ? (
          <AlertTable alerts={detail.securityAlerts} />
        ) : (
          <p className="muted">No alerts.</p>
        )}
      </section>

      <section className="card">
        <h2>Daily activity</h2>
        <SortableTable
          columns={["Date", "Product", "Commits", "First to last", "Work done", "Quality", "Security", "Rating"]}
          rows={detail.days.map((day) => ({
            key: String(`${day.date}-${day.productId}`),
            values: {
              Date: day.date,
              Product: day.productName,
              "Work done": day.work,
              Rating: ratingRank(day.rating),
              Commits: day.commits,
              "First to last": spanMinutes(day.first, day.last),
              Quality: day.quality,
              Security: day.security,
            },
            row: (
              <tr>
                <td className="title">{shortDate(day.date)}</td>
                <td data-label="Product">{day.productName}</td>
                <td data-label="Commits">{day.commits}</td>
                <td data-label="First to last">{timeSpan(day.first, day.last)}</td>
                <td data-label="Work done" className="wide">
                  {day.work}
                </td>
                <td data-label="Quality">
                  <Score value={day.quality} />
                </td>
                <td data-label="Security">
                  <Score value={day.security} />
                </td>
                <td data-label="Rating">
                  <RatingBadge rating={day.rating} why={day.why} />
                </td>
              </tr>
            ),
          }))}
        />
      </section>
    </>
  );
}
