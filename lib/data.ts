// The only place pages get data from. It comes from the database once the
// scheduled run has saved something there, and from the sample data until then.
import { connection } from "next/server";
import { cache } from "react";
import { hasDatabase } from "./db";
import { overallRating, RATINGS } from "./rating";
import * as sample from "./sample-data";
import { readStored } from "./store";
import { SCORE_THRESHOLDS } from "./scores";
import type {
  DailyRecord,
  Developer,
  DeveloperDetail,
  DeveloperOverview,
  DeveloperRow,
  DeveloperSummary,
  Product,
  ProductReport,
  Report,
  ReportQuery,
  Scores,
  Summary,
  SecurityAlert,
  SecurityAlertView,
  SettingsGroup,
} from "./types";

const sum = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + value(item), 0);

/** Adds up commits and averages the scores, weighted by commits. */
function combine(items: Scores[]): Scores {
  const commits = sum(items, (item) => item.commits);
  const weighted = (key: "quality" | "security") =>
    commits ? sum(items, (item) => item[key] * item.commits) / commits : 0;
  return { commits, quality: weighted("quality"), security: weighted("security") };
}

/** Each piece of work once, newest first. */
function workList(records: DailyRecord[]) {
  const items = new Map<string, string>();
  for (const record of [...records].sort((a, b) => b.date.localeCompare(a.date))) {
    for (const item of record.work.split(", ")) {
      const key = item.toLowerCase();
      if (!items.has(key)) items.set(key, item);
    }
  }
  return [...items.values()].join(", ");
}

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Read once per request. */
const load = cache(async () => {
  const data = await loadAll();
  // Fixed alerts are left out of every list and count.
  return { ...data, alerts: data.alerts.filter((a) => a.status !== "Fixed") };
});

async function loadAll() {
  await connection();
  if (hasDatabase()) {
    const stored = await readStored();
    if (stored.records.length) return { ...stored, isSample: false };
  }
  return {
    products: sample.products,
    developers: sample.developers,
    // Made-up ratings and times, only so that the sample screens are not empty.
    records: sample.dailyRecords.map((r, i) => ({
      ...r,
      first: clock(10 * 60 + ((i * 17) % 120)),
      last: clock(10 * 60 + ((i * 17) % 120) + Math.min(r.commits - 1, 8) * 55),
      rating: RATINGS[r.commits >= 5 ? 0 : r.commits >= 2 ? 1 : 2],
    })),
    alerts: sample.securityAlerts,
    isSample: true,
  };
}
type Dataset = Awaited<ReturnType<typeof load>>;

const findProduct = (data: Dataset, id: string) => data.products.find((p) => p.id === id)!;
const findDeveloper = (data: Dataset, id: string) => data.developers.find((d) => d.id === id)!;

const toAlertView = (data: Dataset, alert: SecurityAlert): SecurityAlertView => ({
  ...alert,
  productName: findProduct(data, alert.productId).name,
  developerName: findDeveloper(data, alert.developerId).name,
});

const dates = (data: Dataset) => data.records.map((r) => r.date).sort();

export async function isSampleData(): Promise<boolean> {
  return (await load()).isSample;
}

export async function getProducts(): Promise<Product[]> {
  return (await load()).products;
}

export async function getDevelopers(): Promise<Developer[]> {
  return (await load()).developers;
}

export async function getPeriods(): Promise<{ latestDate: string; months: string[] }> {
  const all = dates(await load());
  return {
    latestDate: all[all.length - 1],
    months: [...new Set(all.map((date) => date.slice(0, 7)))].reverse(),
  };
}

/** `records` are all the chosen ones, `shown` those that pass the rating filter. */
function dayByDay(data: Dataset, records: DailyRecord[], shown: DailyRecord[]): Summary {
  const dates = [...new Set(shown.map((r) => r.date))].sort();
  return {
    dates,
    rows: data.developers
      .filter((developer) => shown.some((r) => r.developerId === developer.id))
      .map((developer) => ({
        developer,
        days: dates.map((date) => {
          const own = records.filter((r) => r.developerId === developer.id && r.date === date);
          if (own.length === 0) return null;
          return own.some((r) => shown.includes(r)) ? { rating: overallRating(own) } : "other";
        }),
      })),
  };
}

/** Returns null when the chosen period and product have no data. */
export async function getReport({ mode, period, productId, developerId, rating }: ReportQuery): Promise<Report | null> {
  const inPeriod = (date: string) =>
    mode === "daily" ? date === period : date.slice(0, 7) === period;

  const data = await load();
  const chosen = data.records.filter(
    (r) =>
      inPeriod(r.date) &&
      (!productId || r.productId === productId) &&
      (!developerId || r.developerId === developerId),
  );
  const records = rating ? chosen.filter((r) => r.rating === rating) : chosen;
  if (records.length === 0) return null;

  const alerts = data.alerts.filter((a) => inPeriod(a.date));

  const products: ProductReport[] = data.products.flatMap((product) => {
    const ofProduct = records.filter((r) => r.productId === product.id);
    if (ofProduct.length === 0) return [];

    const developers: DeveloperRow[] = data.developers
      .flatMap((developer) => {
        const own = ofProduct.filter((r) => r.developerId === developer.id);
        if (own.length === 0) return [];
        return [
          {
            developer,
            ...combine(own),
            work: workList(own),
            rating: overallRating(own),
            // HH:MM text sorts in time order. Only meaningful for a single day.
            first: own.flatMap((r) => r.first ?? []).sort()[0],
            last: own.flatMap((r) => r.last ?? []).sort().at(-1),
            alerts: alerts.filter(
              (a) => a.productId === product.id && a.developerId === developer.id,
            ).length,
          },
        ];
      })
      .sort((a, b) => b.commits - a.commits);

    // A product's score is the plain average of its developers' scores.
    return [
      {
        product,
        developers,
        commits: sum(developers, (d) => d.commits),
        quality: sum(developers, (d) => d.quality) / developers.length,
        security: sum(developers, (d) => d.security) / developers.length,
      },
    ];
  });

  const days = records.map((r) => r.date).sort();
  return {
    from: days[0],
    to: days[days.length - 1],
    activeDevelopers: new Set(records.map((r) => r.developerId)).size,
    products,
    summary: dayByDay(data, chosen, records),
    single: developerId
      ? {
          developer: findDeveloper(data, developerId),
          days: [...records]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((r) => ({ ...r, productName: findProduct(data, r.productId).name })),
        }
      : undefined,
    ...combine(products),
  };
}

function summarise(
  data: Dataset,
  developerId: string,
  records: DailyRecord[],
  alerts: SecurityAlert[],
): DeveloperSummary {
  return {
    developer: findDeveloper(data, developerId),
    products: data.products.filter((p) => records.some((r) => r.productId === p.id)),
    rating: overallRating(records),
    alerts: alerts.filter((a) => a.developerId === developerId).length,
    ...combine(records),
  };
}

/** Commits in days 1-7, 8-14 and so on, up to the last day that has data. */
function byWeek(records: DailyRecord[], lastDay: number) {
  const starts = [1, 8, 15, 22, 29].filter((start) => start <= lastDay);
  return starts.map((start) => {
    const end = Math.min(start + 6, lastDay);
    return {
      label: start === end ? String(start) : `${start}-${end}`,
      commits: sum(
        records.filter((r) => {
          const day = Number(r.date.slice(8));
          return day >= start && day <= end;
        }),
        (r) => r.commits,
      ),
    };
  });
}

/** Developers with commits in one month, most commits first. */
export async function getDeveloperOverview(
  month: string,
  productId?: string,
): Promise<DeveloperOverview[]> {
  const data = await load();
  const inMonth = data.records.filter((r) => r.date.startsWith(month));
  if (inMonth.length === 0) return [];

  const lastDay = Math.max(...inMonth.map((r) => Number(r.date.slice(8))));
  const records = inMonth.filter((r) => !productId || r.productId === productId);
  const alerts = data.alerts.filter(
    (a) => a.date.startsWith(month) && (!productId || a.productId === productId),
  );

  return data.developers
    .flatMap((developer) => {
      const own = records.filter((r) => r.developerId === developer.id);
      if (own.length === 0) return [];
      const recentDates = [...new Set(own.map((r) => r.date))].sort().reverse().slice(0, 3);
      return [
        {
          ...summarise(data, developer.id, own, alerts),
          weeks: byWeek(own, lastDay),
          recent: recentDates.map((date) => ({
            date,
            work: workList(own.filter((r) => r.date === date)),
          })),
        },
      ];
    })
    .sort((a, b) => b.commits - a.commits);
}

export async function getDeveloper(id: string): Promise<DeveloperDetail | null> {
  const data = await load();
  const records = data.records.filter((r) => r.developerId === id);
  if (records.length === 0) return null;

  const summary = summarise(data, id, records, data.alerts);
  const days = records.map((r) => r.date).sort();

  return {
    ...summary,
    from: days[0],
    to: days[days.length - 1],
    byProduct: summary.products.map((product) => {
      const own = records.filter((r) => r.productId === product.id);
      return { product, ...combine(own), work: workList(own) };
    }),
    days: records
      .map((r) => ({ ...r, productName: findProduct(data, r.productId).name }))
      .sort((a, b) => b.date.localeCompare(a.date)),
    securityAlerts: data.alerts
      .filter((a) => a.developerId === id)
      .map((a) => toAlertView(data, a)),
  };
}

export async function getSecurityAlerts(): Promise<SecurityAlertView[]> {
  const data = await load();
  return [...data.alerts]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((a) => toAlertView(data, a));
}

export async function getSettings(): Promise<SettingsGroup[]> {
  const { organisation, workspace, timeZone } = sample.settings;
  const dataSource = (await load()).isSample ? "Sample data" : "Database, filled by the scheduled run";
  return [
    {
      title: "General",
      items: [
        { label: "Organisation", value: organisation },
        { label: "Workspace", value: workspace },
        { label: "Time zone", value: timeZone },
      ],
    },
    {
      title: "Score colours",
      items: [
        { label: "Green", value: `${SCORE_THRESHOLDS.good} and above` },
        { label: "Orange", value: `${SCORE_THRESHOLDS.poor} to below ${SCORE_THRESHOLDS.good}` },
        { label: "Red", value: `Below ${SCORE_THRESHOLDS.poor}` },
      ],
    },
    {
      title: "Rating",
      items: [
        { label: "Levels", value: "Good, Reasonable, Light" },
        { label: "Judged on", value: "The work done and how complex it was, not commit count" },
      ],
    },
    {
      title: "Data",
      items: [{ label: "Source", value: dataSource }],
    },
  ];
}
