// The only place pages get data from. It comes from the database once the
// scheduled run has saved something there, and from the sample data until then.
import { connection } from "next/server";
import { cache } from "react";
import { hasDatabase } from "./db";
import { overallRating, RATINGS, type Rating } from "./rating";
import * as sample from "./sample-data";
import { readStored } from "./store";
import { SCORE_THRESHOLDS } from "./scores";
import type {
  DailyRecord,
  Developer,
  DeveloperDetail,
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
  Why,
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

/** The grounds the run gave for a rating, newest first. */
function explain(records: DailyRecord[]): Why {
  const rating = overallRating(records);
  if (!rating) return { title: "Not rated", points: [] };
  const rated = records.filter((r) => r.rating);
  // Over several days, show the grounds of the days that match the average.
  const matching = rated.filter((r) => r.rating === rating);
  const points = [...(matching.length ? matching : rated)]
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((r) => r.reasons ?? []);
  return {
    title:
      rated.length > 1
        ? `Why ${rating} (${matching.length} of ${rated.length} daily ratings)`
        : `Why ${rating}`,
    points: [...new Set(points)].slice(0, 3),
  };
}

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Read once per request. */
const load = cache(async () => {
  const data = await loadAll();
  // Fixed alerts are left out of every list and count.
  return { ...data, alerts: data.alerts.filter((a) => a.status !== "Fixed") };
});

const SAMPLE_REASONS: Record<Rating, string[]> = {
  Good: ["Built a whole feature", "Handled the difficult cases", "Added checks for permissions"],
  Reasonable: ["One moderate change", "A few small fixes", "No complex logic"],
  Light: ["Only text or styling changes", "No new logic", "Small in scope"],
};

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
      reasons: SAMPLE_REASONS[RATINGS[r.commits >= 5 ? 0 : r.commits >= 2 ? 1 : 2]],
    })),
    alerts: sample.securityAlerts,
    // Made-up, like the ratings above.
    usage: [...new Set(sample.dailyRecords.map((r) => r.date))].map((date, i) => ({
      date,
      input: 180_000 + ((i * 7919) % 90_000),
      cached: 900_000 + ((i * 104_729) % 400_000),
      output: 25_000 + ((i * 3571) % 15_000),
    })),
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

/** The ids of the products each developer has worked on. */
export async function getDeveloperProducts(): Promise<Record<string, string[]>> {
  const map: Record<string, string[]> = {};
  for (const { developerId, productId } of (await load()).records) {
    const own = (map[developerId] ??= []);
    if (!own.includes(productId)) own.push(productId);
  }
  return map;
}

export async function getPeriods(): Promise<{ latestDate: string; months: string[] }> {
  const all = dates(await load());
  return {
    latestDate: all[all.length - 1],
    months: [...new Set(all.map((date) => date.slice(0, 7)))].reverse(),
  };
}

/** Sorts Light, Reasonable, Good, then unrated. Fewer commits first within a rating. */
function lowestFirst(a: Ranked, b: Ranked) {
  const order = { Light: 0, Reasonable: 1, Good: 2 };
  const rank = (p: Ranked) => (p.rating ? order[p.rating] : 3);
  return rank(a) - rank(b) || a.commits - b.commits;
}
type Ranked = { rating?: Rating; commits: number };

/** `records` are all the chosen ones, `shown` those that pass the rating filter. */
function dayByDay(data: Dataset, records: DailyRecord[], shown: DailyRecord[]): Summary {
  const dates = [...new Set(shown.map((r) => r.date))].sort();
  return {
    dates,
    rows: data.developers
      .filter((developer) => shown.some((r) => r.developerId === developer.id))
      .map((developer) => {
        const own = shown.filter((r) => r.developerId === developer.id);
        return { developer, rating: overallRating(own), commits: sum(own, (r) => r.commits) };
      })
      .sort(lowestFirst)
      .map(({ developer }) => ({
        developer,
        days: dates.map((date) => {
          const own = records.filter((r) => r.developerId === developer.id && r.date === date);
          if (own.length === 0) return null;
          return own.some((r) => shown.includes(r)) ? { rating: overallRating(own), why: explain(own) } : "other";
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
  const usage = data.usage.filter((u) => inPeriod(u.date));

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
            why: explain(own),
            // HH:MM text sorts in time order. Only meaningful for a single day.
            first: own.flatMap((r) => r.first ?? []).sort()[0],
            last: own.flatMap((r) => r.last ?? []).sort().at(-1),
            alerts: alerts.filter(
              (a) => a.productId === product.id && a.developerId === developer.id,
            ).length,
          },
        ];
      })
      .sort(lowestFirst);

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
    tokens: usage.length
      ? {
          input: sum(usage, (u) => u.input),
          cached: sum(usage, (u) => u.cached),
          output: sum(usage, (u) => u.output),
        }
      : undefined,
    alerts: alerts.filter(
      (a) =>
        (!productId || a.productId === productId) &&
        (!developerId || a.developerId === developerId),
    ).length,
    single: developerId
      ? {
          developer: findDeveloper(data, developerId),
          days: [...records]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((r) => ({ ...r, why: explain([r]), productName: findProduct(data, r.productId).name })),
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
    why: explain(records),
    alerts: alerts.filter((a) => a.developerId === developerId).length,
    ...combine(records),
  };
}

/** Developers with commits in one month, the lowest rating first. */
export async function getDeveloperOverview(
  month: string,
  productId?: string,
): Promise<DeveloperSummary[]> {
  const data = await load();
  const chosen = (item: { date: string; productId: string }) =>
    item.date.startsWith(month) && (!productId || item.productId === productId);
  const records = data.records.filter(chosen);
  const alerts = data.alerts.filter(chosen);

  return data.developers
    .flatMap((developer) => {
      const own = records.filter((r) => r.developerId === developer.id);
      return own.length ? [summarise(data, developer.id, own, alerts)] : [];
    })
    .sort(lowestFirst);
}

/** Returns null for an unknown developer. A filter that matches nothing gives empty lists. */
export async function getDeveloper(
  id: string,
  { month, productId, rating }: { month?: string; productId?: string; rating?: Rating } = {},
): Promise<DeveloperDetail | null> {
  const data = await load();
  if (!data.records.some((r) => r.developerId === id)) return null;

  const chosen = (item: { developerId: string; date: string; productId: string }) =>
    item.developerId === id &&
    (!month || item.date.startsWith(month)) &&
    (!productId || item.productId === productId);
  const records = data.records.filter((r) => chosen(r) && (!rating || r.rating === rating));
  // Alerts have no rating, so that filter leaves them alone.
  const alerts = data.alerts.filter(chosen);

  const summary = summarise(data, id, records, alerts);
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
      .map((r) => ({ ...r, why: explain([r]), productName: findProduct(data, r.productId).name }))
      .sort((a, b) => b.date.localeCompare(a.date)),
    securityAlerts: alerts.map((a) => toAlertView(data, a)),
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
