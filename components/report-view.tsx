import Link from "next/link";
import { initials, longDate, timeSpan, monthDay, shortNumber, spanMinutes } from "@/lib/format";
import { SortableTable } from "@/components/sortable-table";
import { AlertCount, RatingBadge, Score } from "@/components/ui";
import { ratingRank, type Rating } from "@/lib/rating";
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
      <Totals report={report} single={single} rating={rating} alertsUrl={alertsUrl} />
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

/** No commits sorts lowest, then Light, Reasonable and Good. */
function dayRank(day: Summary["rows"][number]["days"][number]) {
  if (day === null) return 0;
  if (day === "other" || !day.rating) return 4;
  return { Light: 1, Reasonable: 2, Good: 3 }[day.rating];
}

function SummaryTable({ summary: { dates, rows } }: { summary: Summary }) {
  const names = rows.map((row) => row.developer.name).sort((a, b) => a.localeCompare(b));
  return (
    <section className="card">
      <h2>Summary</h2>
      <div className="scroll">
        <SortableTable
          className="matrix"
          columns={["Developer", ...dates.map(monthDay)]}
          rows={rows.map((row) => ({
            key: row.developer.id,
            values: {
              // The developer column sorts by name, a date column by that day's rating.
              Developer: names.indexOf(row.developer.name),
              ...Object.fromEntries(dates.map((date, i) => [monthDay(date), dayRank(row.days[i])])),
            },
            row: (
              <tr>
                <th scope="row">
                  <Link href={`/developers/${row.developer.id}`}>{row.developer.name}</Link>
                </th>
                {row.days.map((day, i) => (
                  <td key={dates[i]}>
                    {day === "other" ? (
                      <span className="muted small">other</span>
                    ) : day ? (
                      <RatingBadge rating={day.rating} why={day.why} />
                    ) : (
                      <span className="muted">-</span>
                    )}
                  </td>
                ))}
              </tr>
            ),
          }))}
        />
      </div>
      <p className="muted small">
        <strong>Good</strong>: complex work, a whole feature or several solid pieces.{" "}
        <strong>Reasonable</strong>: in line with a working day. <strong>Light</strong>: only small,
        simple changes. A dash (-) means no commits were found that day.
      </p>
    </section>
  );
}

/** The figures for the whole selection, as one small table. */
function Totals({
  report,
  single,
  rating,
  alertsUrl,
}: {
  report: Report;
  single: boolean;
  rating?: Rating;
  alertsUrl: string;
}) {
  // Tokens are those of the whole scheduled run, which reads all products together.
  const { tokens } = report;
  const items: [string, React.ReactNode][] = [
    single
      ? ["Product", report.products[0].product.name]
      : ["Products", report.products.length],
    report.single
      ? [rating ? `Days rated ${rating}` : "Days with commits", report.summary.dates.length]
      : ["Active developers", report.activeDevelopers],
    ["Commits", report.commits],
    ["Code quality", `${report.quality.toFixed(1)} / 10`],
    ["Security score", `${report.security.toFixed(1)} / 10`],
    [
      "Security alerts",
      // The link is stretched over its whole cell in CSS.
      <Link key="alerts" className="alerts-link row-link" href={alertsUrl}>
        {report.alerts}
      </Link>,
    ],
    [
      "Claude tokens",
      tokens ? shortNumber(tokens.input + tokens.cached + tokens.output) : "–",
    ],
  ];

  // The alerts column is tinted while there is something to look at.
  const tone = (label: string) => {
    if (label !== "Security alerts") return undefined;
    return report.alerts ? "alerts-cell urgent" : "alerts-cell";
  };

  return (
    <div className="card totals">
      <table>
        <thead>
          <tr>
            {items.map(([label]) => (
              <th key={label} className={tone(label)}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {items.map(([label, value]) => (
              <td key={label} data-label={label} className={tone(label)}>
                {value}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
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
      <SortableTable
        className="ratings"
        columns={["Developer", "Product", "Rating"]}
        rows={rows.map((row) => ({
          key: `${row.product.id}-${row.developer.id}`,
          values: {
            Developer: row.developer.name,
            Product: row.product.name,
            Rating: ratingRank(row.rating),
          },
          row: (
            <tr className="clickable">
              <td className="title">
                {/* The link is stretched over the whole row in CSS. */}
                <Link className="row-link" href={`/developers/${row.developer.id}`}>
                  {row.developer.name}
                </Link>
              </td>
              <td data-label="Product">{row.product.name}</td>
              <td data-label="Rating">
                <RatingBadge rating={row.rating} why={row.why} />
              </td>
            </tr>
          ),
        }))}
      />
    </section>
  );
}

function DaysTable({ developer, days }: NonNullable<Report["single"]>) {
  return (
    <section className="card">
      <h2>{developer.name}, day by day</h2>
      <SortableTable
          columns={["Date", "Product", "Work done", "Commits", "First to last", "Quality", "Security", "Rating"]}
          rows={days.map((day) => ({
            key: String(`${day.date}-${day.productName}`),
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
              <td className="title">{monthDay(day.date)}</td>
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
                <RatingBadge rating={day.rating} why={day.why} />
              </td>
            </tr>
            ),
          }))}
        />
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
      <SortableTable
          className="report"
          widths={widths}
          columns={[
            "Developer",
            "Commits",
            ...(oneDay ? ["First to last"] : []),
            "Work done",
            "Quality",
            "Security",
            "Alerts",
            "Rating",
          ]}
          rows={item.developers.map((row) => ({
            key: String(row.developer.id),
            values: {
              Developer: row.developer.name,
              "Work done": row.work,
              Rating: ratingRank(row.rating),
              Commits: row.commits,
              ...(oneDay ? { "First to last": spanMinutes(row.first, row.last) } : {}),
              Quality: row.quality,
              Security: row.security,
              Alerts: row.alerts,
            },
            row: (
              <tr>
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
                <RatingBadge rating={row.rating} why={row.why} />
              </td>
            </tr>
            ),
          }))}
        />
    </section>
  );
}
