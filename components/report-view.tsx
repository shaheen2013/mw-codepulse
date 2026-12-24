import Link from "next/link";
import { initials, longDate, timeSpan, weekDay } from "@/lib/format";
import { AlertCount, Badge, RatingBadge, Score, Stats } from "@/components/ui";
import type { Rating } from "@/lib/rating";
import type { Product, ProductReport, Report, Summary } from "@/lib/types";

export function ReportView({
  report,
  single,
  monthly,
  rating,
  alertsUrl,
}: {
  report: Report;
  single: boolean;
  monthly: boolean;
  rating?: Rating;
  /** The Security Alerts page for the same period and filters. */
  alertsUrl: string;
}) {
  const { products } = report;

  return (
    <>
      <Stats
        items={[
          single
            ? { label: "Product", value: products[0].product.name }
            : { label: "Products", value: String(products.length), note: "with commits" },
          {
            label: "Commits",
            value: String(report.commits),
            note: single ? undefined : "across all products",
          },
          report.single
            ? { label: rating ? `Days rated ${rating}` : "Days with commits", value: String(report.summary.dates.length) }
            : { label: "Active developers", value: String(report.activeDevelopers) },
          { label: "Code quality", value: `${report.quality.toFixed(1)} / 10` },
          { label: "Security score", value: `${report.security.toFixed(1)} / 10` },
          {
            label: "Security alerts",
            value: String(report.alerts),
            note: report.alerts ? "click to see them" : "none open",
            href: alertsUrl,
          },
        ]}
      />
      {report.from === report.to && <RatingList report={report} />}
      {monthly &&
        (report.single ? (
          <DaysTable {...report.single} />
        ) : (
          <SummaryTable summary={report.summary} />
        ))}
      <details className="more">
        <summary>All details by product</summary>
        {products.map((item) => (
          <ProductTable key={item.product.id} item={item} oneDay={report.from === report.to} />
        ))}
      </details>
      {rating && (
        <p className="muted footnote">Commits and scores count only the work rated {rating}.</p>
      )}
      <p className="muted footnote">Alerts counts the security alerts raised in this period that are not fixed yet.</p>
    </>
  );
}

function SummaryTable({ summary: { dates, rows } }: { summary: Summary }) {
  return (
    <section className="card">
      <h2>Summary</h2>
      <div className="scroll">
        <table className="matrix">
          <thead>
            <tr>
              <th>Developer</th>
              {dates.map((date) => (
                <th key={date}>{weekDay(date)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.developer.id}>
                <th scope="row">
                  <Link href={`/developers/${row.developer.id}`}>{row.developer.name}</Link>
                </th>
                {row.days.map((day, i) => (
                  <td key={dates[i]}>
                    {day === "other" ? (
                      <span className="muted">—</span>
                    ) : day ? (
                      <RatingBadge rating={day.rating} />
                    ) : (
                      <Badge tone="none">No commits</Badge>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">
        <strong>Good</strong>: complex work, a whole feature or several solid pieces.{" "}
        <strong>Reasonable</strong>: in line with a working day. <strong>Light</strong>: only small,
        simple changes. <strong>No commits</strong>: nothing found in the connected repositories.
      </p>
    </section>
  );
}

/** One day's ratings in the shortest form, the weakest first. */
function RatingList({ report }: { report: Report }) {
  const order = { Light: 0, Reasonable: 1, Good: 2 };
  const rows = report.products
    .flatMap(({ product, developers }) => developers.map((row) => ({ product, ...row })))
    .sort((a, b) => (a.rating ? order[a.rating] : 3) - (b.rating ? order[b.rating] : 3));

  return (
    <section className="card">
      <h2>Rating, {longDate(report.from)}</h2>
      <table className="ratings">
        <thead>
          <tr>
            <th>Developer</th>
            <th>Product</th>
            <th>Rating</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.product.id}-${row.developer.id}`} className="clickable">
              <td className="title">
                {/* The link is stretched over the whole row in CSS. */}
                <Link className="row-link" href={`/developers/${row.developer.id}`}>
                  {row.developer.name}
                </Link>
              </td>
              <td data-label="Product">{row.product.name}</td>
              <td data-label="Rating">
                <RatingBadge rating={row.rating} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function DaysTable({ developer, days }: NonNullable<Report["single"]>) {
  return (
    <section className="card">
      <h2>{developer.name}, day by day</h2>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Product</th>
            <th>Work done</th>
            <th>Commits</th>
            <th>First to last</th>
            <th>Quality</th>
            <th>Security</th>
            <th>Rating</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={`${day.date}-${day.productName}`}>
              <td className="title">{weekDay(day.date)}</td>
              <td data-label="Product">{day.productName}</td>
              <td data-label="Work done" className="wide">
                {day.work}
              </td>
              <td data-label="Commits">{day.commits}</td>
              <td data-label="First to last">{timeSpan(day.first, day.last)}</td>
              <td data-label="Quality">
                <Score value={day.quality} />
              </td>
              <td data-label="Security">
                <Score value={day.security} />
              </td>
              <td data-label="Rating">
                <RatingBadge rating={day.rating} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** The name opens the product's repository on GitHub. More repositories are listed after it. */
function ProductName({ name, repos = [] }: Product) {
  if (repos.length === 0) return name;
  return repos.map((url, i) => (
    <a key={url} className="repo" href={url} target="_blank" rel="noreferrer" title={url}>
      {i === 0 ? name : url.split("/").pop()} <span aria-hidden>↗</span>
    </a>
  ));
}

function ProductTable({ item, oneDay }: { item: ProductReport; oneDay: boolean }) {
  // Same column widths in every product table.
  const widths = oneDay ? [19, 9, 13, 20, 9, 9, 8, 13] : [20, 11, 25, 11, 11, 9, 13];
  return (
    <section className="card">
      <h2>
        <ProductName {...item.product} />
      </h2>
      <table className="report">
        <colgroup>
          {widths.map((width, i) => (
            <col key={i} style={{ width: `${width}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th>Developer</th>
            <th>Commits</th>
            {oneDay && <th>First to last</th>}
            <th>Work done</th>
            <th>Quality</th>
            <th>Security</th>
            <th>Alerts</th>
            <th>Rating</th>
          </tr>
        </thead>
        <tbody>
          {item.developers.map((row) => (
            <tr key={row.developer.id}>
              <td className="title">
                <Link className="person" href={`/developers/${row.developer.id}`}>
                  <span className="avatar" aria-hidden>
                    {initials(row.developer.name)}
                  </span>
                  {row.developer.name}
                </Link>
                {row.developer.emails?.map((email) => (
                  <div key={email} className="email muted">
                    {email}
                  </div>
                ))}
              </td>
              <td data-label="Commits">{row.commits}</td>
              {oneDay && <td data-label="First to last">{timeSpan(row.first, row.last)}</td>}
              <td data-label="Work done" className="wide">
                {row.work}
              </td>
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
    </section>
  );
}
