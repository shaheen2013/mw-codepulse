import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { scoreTone, type Tone } from "./scores";
import { timeSpan, monthDay } from "./format";
import type { Report } from "./types";

type Colour = [number, number, number];

/** The badge colours of the screen: background and text. */
const COLOURS: Record<Tone | "info", { fill: Colour; text: Colour }> = {
  good: { fill: [231, 247, 238], text: [8, 122, 72] },
  info: { fill: [230, 240, 253], text: [29, 91, 184] },
  warn: { fill: [255, 246, 229], text: [178, 80, 0] },
  bad: { fill: [253, 236, 236], text: [192, 38, 38] },
};
const RATING_TONE = { Good: "good", Reasonable: "info", Light: "warn" } as const;

/** Builds the report shown on screen as a PDF and downloads it. */
export function downloadReportPdf(report: Report, subtitle: string, fileName: string) {
  const doc = new jsPDF({ orientation: "landscape" });

  doc.setFontSize(16).text("MW CodePulse: Performance Report", 14, 16);
  doc.setFontSize(10).text(subtitle, 14, 23);
  doc.text(
    [
      `Commits: ${report.commits}`,
      report.single
        ? `Days with commits: ${report.summary.dates.length}`
        : `Active developers: ${report.activeDevelopers}`,
      `Code quality: ${report.quality.toFixed(1)} / 10`,
      `Security score: ${report.security.toFixed(1)} / 10`,
      `Security alerts: ${report.alerts}`,
    ].join("     "),
    14,
    30,
  );

  let y = 40;
  /** Where the next table can start, after the one just drawn. */
  const below = () => (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;

  // One day starts with the short rating list, the weakest first, as on screen.
  if (report.from === report.to) {
    const order = { Light: 0, Reasonable: 1, Good: 2 };
    const rows = report.products
      .flatMap(({ product, developers }) => developers.map((row) => ({ product, ...row })))
      .sort((a, b) => (a.rating ? order[a.rating] : 3) - (b.rating ? order[b.rating] : 3));
    doc.setFontSize(12).text("Rating", 14, y);
    autoTable(doc, {
      theme: "grid",
      startY: y + 3,
      head: [["Developer", "Product", "Rating"]],
      body: rows.map((row) => [row.developer.name, row.product.name, row.rating ?? "Not rated"]),
      headStyles: { fillColor: [51, 70, 211] },
      didParseCell: ({ section, column, row, cell }) => {
        const rating = rows[row.index]?.rating;
        if (section !== "body" || column.index !== 2 || !rating) return;
        cell.styles.fillColor = COLOURS[RATING_TONE[rating]].fill;
        cell.styles.textColor = COLOURS[RATING_TONE[rating]].text;
        cell.styles.fontStyle = "bold";
      },
    });
    y = below();
  }

  // A monthly report starts with the day by day summary, ten days to a table.
  const { dates, rows } = report.summary;
  if (report.single && dates.length > 1) {
    const { developer, days } = report.single;
    doc.setFontSize(12).text(`${developer.name}, day by day`, 14, y);
    autoTable(doc, {
      theme: "grid",
      startY: y + 3,
      head: [["Date", "Product", "Work done", "Commits", "First to last", "Quality", "Security", "Rating"]],
      body: days.map((day) => [
        monthDay(day.date),
        day.productName,
        day.work,
        day.commits,
        timeSpan(day.first, day.last),
        day.quality.toFixed(1),
        day.security.toFixed(1),
        day.rating ?? "Not rated",
      ]),
      headStyles: { fillColor: [51, 70, 211] },
      columnStyles: {
        0: { cellWidth: 22 },
        1: { cellWidth: 30 },
        3: { cellWidth: 21 },
        4: { cellWidth: 28 },
        5: { cellWidth: 19 },
        6: { cellWidth: 21 },
        7: { cellWidth: 27 },
      },
      didParseCell: ({ section, column, row, cell }) => {
        if (section !== "body") return;
        const day = days[row.index];
        const tone = [
          null,
          null,
          null,
          null,
          null,
          scoreTone(day.quality),
          scoreTone(day.security),
          day.rating && RATING_TONE[day.rating],
        ][column.index];
        if (!tone) return;
        cell.styles.fillColor = COLOURS[tone].fill;
        cell.styles.textColor = COLOURS[tone].text;
      },
    });
    y = below();
  } else if (dates.length > 1) {
    doc.setFontSize(12).text("Summary", 14, y);
    y += 3;
    for (let from = 0; from < dates.length; from += 10) {
      autoTable(doc, {
        theme: "grid",
        startY: y,
        head: [["Developer", ...dates.slice(from, from + 10).map(monthDay)]],
        body: rows.map((row) => [
          row.developer.name,
          ...row.days
            .slice(from, from + 10)
            .map((day) => (day === "other" ? "other" : day ? (day.rating ?? "Not rated") : "-")),
        ]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [51, 70, 211] },
        columnStyles: { 0: { cellWidth: 40 } },
        didParseCell: ({ section, column, row, cell }) => {
          if (section !== "body" || column.index === 0) return;
          const day = rows[row.index].days[from + column.index - 1];
          const rating = day === "other" ? undefined : day?.rating;
          if (!rating) return;
          cell.styles.fillColor = COLOURS[RATING_TONE[rating]].fill;
          cell.styles.textColor = COLOURS[RATING_TONE[rating]].text;
        },
      });
      y = below();
    }
  }
  const oneDay = report.from === report.to;
  for (const { product, developers } of report.products) {
    // Start a new page rather than leave a heading at the bottom of one.
    if (y > doc.internal.pageSize.getHeight() - 35) {
      doc.addPage();
      y = 16;
    }
    doc.setFontSize(12).text(product.name, 14, y);
    autoTable(doc, {
      theme: "grid",
      startY: y + 3,
      head: [
        ["Developer", "Commits", ...(oneDay ? ["First to last"] : []), "Work done", "Quality", "Security", "Alerts", "Rating"],
      ],
      body: developers.map((row) => [
        [row.developer.name, ...(row.developer.emails ?? [])].join("\n"),
        row.commits,
        ...(oneDay ? [timeSpan(row.first, row.last)] : []),
        row.work,
        row.quality.toFixed(1),
        row.security.toFixed(1),
        row.alerts,
        row.rating ?? "Not rated",
      ]),
      headStyles: { fillColor: [51, 70, 211] },
      columnStyles: Object.fromEntries(
        // Work done is left to take the remaining width.
        (oneDay ? [36, 22, 28, 0, 21, 22, 18, 28] : [40, 24, 0, 22, 22, 18, 28]).flatMap(
          (cellWidth, i) => (cellWidth ? [[i, { cellWidth }]] : []),
        ),
      ),
      // Quality, security, alerts and rating are coloured as on screen.
      didParseCell: ({ section, column, row, cell }) => {
        if (section !== "body") return;
        const person = developers[row.index];
        const tone = [
          null,
          null,
          ...(oneDay ? [null] : []),
          null,
          scoreTone(person.quality),
          scoreTone(person.security),
          person.alerts ? ("bad" as const) : ("good" as const),
          person.rating && RATING_TONE[person.rating],
        ][column.index];
        if (!tone) return;
        cell.styles.fillColor = COLOURS[tone].fill;
        cell.styles.textColor = COLOURS[tone].text;
        cell.styles.fontStyle = "bold";
      },
    });
    y = below();
  }

  doc.save(fileName);
}
