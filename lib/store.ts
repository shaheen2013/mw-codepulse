// What is stored in the database, and how it is read and written.
import { transaction, type Statement } from "./db";
import type { IngestPayload } from "./ingest";
import type { Rating } from "./rating";
import type { AlertStatus, DailyRecord, SecurityAlert, Severity } from "./types";

const SCHEMA: Statement[] = [
  [`create table if not exists daily_records (
      date date not null,
      product text not null,
      developer text not null,
      commits integer not null,
      work text not null,
      quality double precision not null,
      security double precision not null,
      primary key (date, product, developer)
    )`],
  // Added after the first release, so an older table gets it here.
  ["alter table daily_records add column if not exists rating text"],
  ["alter table daily_records add column if not exists first_at text"],
  ["alter table daily_records add column if not exists last_at text"],
  ["alter table daily_records add column if not exists reason text"],
  [`create table if not exists security_alerts (
      id text primary key,
      date date not null,
      product text not null,
      developer text not null,
      severity text not null,
      issue text not null,
      fix text not null,
      status text not null
    )`],
  [`create table if not exists developer_emails (
      email text primary key,
      developer text not null
    )`],
  [`create table if not exists product_repos (
      url text primary key,
      product text not null
    )`],
  [`create table if not exists token_usage (
      date date primary key,
      input bigint not null,
      cached bigint not null,
      output bigint not null
    )`],
];

/** Creates the tables on first use, so a new database needs no setup step. */
async function run(statements: Statement[]) {
  return (await transaction([...SCHEMA, ...statements])).slice(SCHEMA.length);
}

export const slug = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

export async function readStored() {
  const [records, alerts, repos, emails, usage] = await run([
    [`select date::text as date, product, developer, commits, work, quality, security, rating,
          first_at, last_at, reason
        from daily_records`],
    [`select id, date::text as date, product, developer, severity, issue, fix, status
        from security_alerts`],
    ["select product, url from product_repos order by url"],
    ["select developer, email from developer_emails order by email"],
    ["select date::text as date, input, cached, output from token_usage"],
  ]);

  // Names are stored; ids are derived from them.
  const names = (key: "product" | "developer") =>
    [...new Map([...records, ...alerts].map((r) => [slug(String(r[key])), String(r[key])]))]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));

  return {
    // bigint columns arrive as text.
    usage: usage.map((u) => ({
      date: String(u.date),
      input: Number(u.input),
      cached: Number(u.cached),
      output: Number(u.output),
    })),
    products: names("product").map((p) => ({
      ...p,
      repos: repos.filter((r) => slug(String(r.product)) === p.id).map((r) => String(r.url)),
    })),
    developers: names("developer").map((d) => ({
      ...d,
      emails: emails.filter((e) => slug(String(e.developer)) === d.id).map((e) => String(e.email)),
    })),
    records: records.map(
      (r): DailyRecord => ({
        date: String(r.date),
        productId: slug(String(r.product)),
        developerId: slug(String(r.developer)),
        commits: Number(r.commits),
        work: String(r.work),
        quality: Number(r.quality),
        security: Number(r.security),
        rating: (r.rating ?? undefined) as Rating | undefined,
        reasons: r.reason ? String(r.reason).split("\n") : undefined,
        first: (r.first_at ?? undefined) as string | undefined,
        last: (r.last_at ?? undefined) as string | undefined,
      }),
    ),
    alerts: alerts.map(
      (a): SecurityAlert => ({
        id: String(a.id),
        date: String(a.date),
        productId: slug(String(a.product)),
        developerId: slug(String(a.developer)),
        severity: a.severity as Severity,
        issue: String(a.issue),
        fix: String(a.fix),
        status: a.status as AlertStatus,
      }),
    ),
  };
}

/** Saving the same day again replaces it, so a repeated run never counts twice. */
export async function saveReport({ date, records, alerts, repos, developers, usage }: IngestPayload) {
  const products = [...new Set(records.map((r) => r.product))];
  await run([
    // The last run for a date is the one shown.
    ...(usage
      ? [
          [
            `insert into token_usage (date, input, cached, output) values ($1, $2, $3, $4)
             on conflict (date) do update
               set input = excluded.input, cached = excluded.cached, output = excluded.output`,
            [date, usage.input, usage.cached, usage.output],
          ] as Statement,
        ]
      : []),
    // An email belongs to one developer, the one it was last sent with.
    ...developers.map(
      (d): Statement => [
        `insert into developer_emails (email, developer) values ($1, $2)
         on conflict (email) do update set developer = excluded.developer`,
        [d.email, d.developer],
      ],
    ),
    // A repository belongs to one product, the one it was last sent with.
    ...repos.map(
      (r): Statement => [
        `insert into product_repos (url, product) values ($1, $2)
         on conflict (url) do update set product = excluded.product`,
        [r.url, r.product],
      ],
    ),
    ...products.map(
      (product): Statement => [
        "delete from daily_records where date = $1 and product = $2",
        [date, product],
      ],
    ),
    ...records.map(
      (r): Statement => [
        `insert into daily_records (date, product, developer, commits, work, quality, security, rating,
           first_at, last_at, reason)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [date, r.product, r.developer, r.commits, r.work, r.quality, r.security, r.rating ?? null,
          r.first ?? null, r.last ?? null, r.reasons?.join("\n") ?? null],
      ],
    ),
    // An alert that is already known keeps the date and developer it was raised with.
    ...alerts.map(
      (a): Statement => [
        `insert into security_alerts (id, date, product, developer, severity, issue, fix, status)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (id) do update
           set severity = excluded.severity, issue = excluded.issue,
               fix = excluded.fix, status = excluded.status`,
        [a.id, date, a.product, a.developer, a.severity, a.issue, a.fix, a.status],
      ],
    ),
  ]);
}

export async function readOpenAlerts() {
  const [rows] = await run([
    [`select id, date::text as date, product, developer, severity, issue, fix, status
        from security_alerts where status <> 'Fixed' order by date`],
  ]);
  return rows;
}
