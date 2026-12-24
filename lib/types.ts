import type { Rating } from "./rating";

export type ReportMode = "daily" | "monthly";

export interface Product {
  id: string;
  name: string;
  /** GitHub addresses of its repositories, as sent by the scheduled run. */
  repos?: string[];
}

export interface Developer {
  id: string;
  name: string;
  /** How the person was matched to their Git author, when known. */
  note?: string;
  /** Git author emails, as sent by the scheduled run. */
  emails?: string[];
}

/** One developer's work on one product on one day. */
/** What the popup on a rating says. */
export interface Why {
  title: string;
  points: string[];
}

export interface DailyRecord {
  /** The run's own grounds for the rating, a few short points. */
  reasons?: string[];
  date: string; // YYYY-MM-DD
  productId: string;
  developerId: string;
  commits: number;
  work: string;
  quality: number; // 0 to 10
  security: number; // 0 to 10
  rating?: Rating;
  /** Times of the day's first and last commit, HH:MM in Asia/Dhaka. */
  first?: string;
  last?: string;
}

export type Severity = "Critical" | "High" | "Medium" | "Low";
export type AlertStatus = "Open" | "In progress" | "Fixed";

export interface SecurityAlert {
  id: string;
  date: string;
  productId: string;
  developerId: string;
  severity: Severity;
  issue: string;
  fix: string;
  status: AlertStatus;
}

export interface SecurityAlertView extends SecurityAlert {
  productName: string;
  developerName: string;
}

export interface Scores {
  commits: number;
  quality: number;
  security: number;
}

export interface DeveloperRow extends Scores {
  why: Why;
  developer: Developer;
  work: string;
  rating?: Rating;
  first?: string;
  last?: string;
  alerts: number;
}

export interface ProductReport extends Scores {
  product: Product;
  developers: DeveloperRow[];
}

/** Claude tokens the scheduled run used. `cached` is text read again from its cache. */
export interface TokenUsage {
  input: number;
  cached: number;
  output: number;
}

export interface Report extends Scores {
  /** First and last day that has data in the chosen period. */
  from: string;
  to: string;
  activeDevelopers: number;
  products: ProductReport[];
  summary: Summary;
  /** Open security alerts raised in the period, for the chosen product and developer. */
  alerts: number;
  /** Of the whole run, whatever the filters are. Missing if the run did not report it. */
  tokens?: TokenUsage;
  /** Filled in when one developer is chosen. */
  single?: { developer: Developer; days: DeveloperDay[] };
}

/** One developer's work on one product on one day, for reading. */
export interface DeveloperDay extends Scores {
  why: Why;
  date: string;
  productName: string;
  work: string;
  rating?: Rating;
  first?: string;
  last?: string;
}

/** Each developer's rating day by day. */
export interface Summary {
  /** The days that have data, oldest first. */
  dates: string[];
  /**
   * One entry in `days` for each date. null means no commits that day, and
   * "other" means work that the rating filter leaves out.
   */
  rows: { developer: Developer; days: ({ rating?: Rating; why: Why } | "other" | null)[] }[];
}

export interface ReportQuery {
  mode: ReportMode;
  /** YYYY-MM-DD for daily, YYYY-MM for monthly. */
  period: string;
  /** Leave out for all products. */
  productId?: string;
  /** Leave out for all developers. */
  developerId?: string;
  /** Leave out for all ratings. */
  rating?: Rating;
}

export interface DeveloperSummary extends Scores {
  why: Why;
  developer: Developer;
  products: Product[];
  rating?: Rating;
  alerts: number;
}

export interface DeveloperDetail extends DeveloperSummary {
  from: string;
  to: string;
  byProduct: (Scores & { product: Product; work: string })[];
  days: (DailyRecord & { productName: string; why: Why })[];
  securityAlerts: SecurityAlertView[];
}

export interface SettingsGroup {
  title: string;
  items: { label: string; value: string }[];
}
