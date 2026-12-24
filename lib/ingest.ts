// Checks the body that the scheduled run sends to POST /api/reports.
import { createHash } from "node:crypto";
import { RATINGS, type Rating } from "./rating";
import type { AlertStatus, Severity, TokenUsage } from "./types";

export interface IngestPayload {
  date: string;
  records: {
    product: string;
    developer: string;
    commits: number;
    work: string;
    quality: number;
    security: number;
    rating?: Rating;
    reasons?: string[];
    first?: string;
    last?: string;
  }[];
  alerts: {
    id: string;
    product: string;
    developer: string;
    severity: Severity;
    issue: string;
    fix: string;
    status: AlertStatus;
  }[];
  repos: { product: string; url: string }[];
  developers: { developer: string; email: string }[];
  usage?: TokenUsage;
}

const SEVERITIES = ["Critical", "High", "Medium", "Low"];
const STATUSES = ["Open", "In progress", "Fixed"];

// A run that sends a repository name instead of its product would list that product twice.
const PRODUCT_NAMES: Record<string, string> = {
  "pms-frontend": "PMS",
  "pms-mobile-app": "Mobile app",
};

export function parseIngest(body: unknown): { data: IngestPayload } | { errors: string[] } {
  const errors: string[] = [];
  const object = (value: unknown) =>
    (value && typeof value === "object" ? value : {}) as Record<string, unknown>;

  const text = (value: unknown, path: string) => {
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 500);
    errors.push(`${path} must be a non-empty string`);
    return "";
  };
  const number = (value: unknown, path: string, max: number, whole = false) => {
    const ok =
      typeof value === "number" && value >= 0 && value <= max && (!whole || Number.isInteger(value));
    if (!ok) errors.push(`${path} must be ${whole ? "a whole number" : "a number"} from 0 to ${max}`);
    return ok ? (value as number) : 0;
  };
  const oneOf = <T extends string>(value: unknown, path: string, allowed: string[]) => {
    if (!allowed.includes(value as string)) errors.push(`${path} must be one of ${allowed.join(", ")}`);
    return value as T;
  };
  // Up to three short points, one line each.
  const texts = (value: unknown, path: string) => {
    if (Array.isArray(value) && value.length <= 3)
      return value.map((item, i) => text(item, `${path}[${i}]`).replace(/\s+/g, " "));
    errors.push(`${path} must be a list of at most 3 sentences`);
    return [];
  };
  const time = (value: unknown, path: string) => {
    if (value == null) return undefined;
    if (typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return value;
    errors.push(`${path} must be a time written as HH:MM`);
    return undefined;
  };
  const productName = (value: unknown, path: string) => {
    const name = text(value, path);
    return PRODUCT_NAMES[name.toLowerCase()] ?? name;
  };
  const list = (value: unknown, path: string) => {
    if (Array.isArray(value) && value.length <= 500) return value.map(object);
    errors.push(`${path} must be a list of at most 500 items`);
    return [];
  };

  const root = object(body);
  const date = text(root.date, "date");
  // Rejects dates that do not exist, such as 31 February.
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+parsed) || !parsed.toISOString().startsWith(date))
    errors.push("date must be a real date written as YYYY-MM-DD");

  const records = list(root.records, "records").map((r, i) => ({
    product: productName(r.product, `records[${i}].product`),
    developer: text(r.developer, `records[${i}].developer`),
    commits: number(r.commits, `records[${i}].commits`, 10000, true),
    work: text(r.work, `records[${i}].work`),
    quality: number(r.quality, `records[${i}].quality`, 10),
    security: number(r.security, `records[${i}].security`, 10),
    rating: r.rating == null ? undefined : oneOf<Rating>(r.rating, `records[${i}].rating`, RATINGS),
    reasons:
      r.reasons == null
        ? undefined
        : texts(r.reasons, `records[${i}].reasons`),
    first: time(r.first, `records[${i}].first`),
    last: time(r.last, `records[${i}].last`),
  }));

  const seen = new Set<string>();
  for (const r of records) {
    const key = `${r.product}\n${r.developer}`.toLowerCase();
    if (seen.has(key)) errors.push(`${r.developer} appears twice for ${r.product}`);
    seen.add(key);
  }

  const alerts = list(root.alerts ?? [], "alerts").map((a, i) => {
    const alert = {
      product: productName(a.product, `alerts[${i}].product`),
      developer: text(a.developer, `alerts[${i}].developer`),
      severity: oneOf<Severity>(a.severity, `alerts[${i}].severity`, SEVERITIES),
      issue: text(a.issue, `alerts[${i}].issue`),
      fix: text(a.fix, `alerts[${i}].fix`),
      status: oneOf<AlertStatus>(a.status ?? "Open", `alerts[${i}].status`, STATUSES),
    };
    const id =
      typeof a.id === "string" && a.id
        ? a.id
        : createHash("sha256").update(`${alert.product}\n${alert.issue}`.toLowerCase()).digest("hex").slice(0, 16);
    return { id, ...alert };
  });

  const repos = list(root.repos ?? [], "repos").map((r, i) => {
    const product = productName(r.product, `repos[${i}].product`);
    const url = text(r.url, `repos[${i}].url`).replace(/(\.git)?\/?$/, "");
    // Shown as a link on the dashboard, so only a plain GitHub address is accepted.
    if (url && !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(url))
      errors.push(`repos[${i}].url must look like https://github.com/owner/name`);
    return { product, url };
  });

  const developers = list(root.developers ?? [], "developers").map((d, i) => {
    const developer = text(d.developer, `developers[${i}].developer`);
    const email = text(d.email, `developers[${i}].email`).toLowerCase();
    if (email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))
      errors.push(`developers[${i}].email must be an email address`);
    return { developer, email };
  });

  const count = (value: unknown, path: string) => number(value, path, 1e12, true);
  const usage =
    root.usage == null
      ? undefined
      : {
          input: count(object(root.usage).input, "usage.input"),
          cached: count(object(root.usage).cached, "usage.cached"),
          output: count(object(root.usage).output, "usage.output"),
        };

  return errors.length
    ? { errors }
    : { data: { date, records, alerts, repos, developers, usage } };
}
