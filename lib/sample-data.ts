// Sample data only. All developers are fictional. Read it through lib/data.ts.
import type { DailyRecord, Developer, Product, SecurityAlert } from "./types";

export const products: Product[] = [
  { id: "pms", name: "PMS" },
  { id: "erp", name: "ERP backend" },
  { id: "mobile", name: "Mobile app" },
];

export const developers: Developer[] = [..."ABCDEFGHIJKL"].map((letter) => ({
  id: letter.toLowerCase(),
  name: `Developer ${letter}`,
  note: "PMS employee linked, Git name matched",
}));

interface Assignment {
  productId: string;
  developerId: string;
  /** Totals for 1 to 22 December. */
  month: { commits: number; quality: number; security: number };
  /** Work done before the 22nd. */
  earlierWork: string[];
  /** Commits in 1-7, 8-14 and 15-21, when they should not be spread evenly. */
  weekly?: number[];
  /** Work on particular days, in place of `earlierWork`. */
  workOn?: Record<string, string>;
  /** The 22nd itself. */
  latest?: { commits: number; quality: number; security: number; work: string };
}

function assignment(
  productId: string,
  developerId: string,
  [commits, quality, security]: [number, number, number],
  earlierWork: string[],
  latest?: [number, number, number, string],
  extra?: Pick<Assignment, "weekly" | "workOn">,
): Assignment {
  return {
    productId,
    developerId,
    month: { commits, quality, security },
    earlierWork,
    ...extra,
    latest: latest && {
      commits: latest[0],
      quality: latest[1],
      security: latest[2],
      work: latest[3],
    },
  };
}

const assignments: Assignment[] = [
  assignment("pms", "a", [150, 8.1, 8.2], ["Meeting scheduling", "Mail fixes"], [22, 8, 8, "Meeting scheduling, mail fixes, deployment"], {
    weekly: [36, 42, 50],
    workOn: { "2026-12-21": "Shared inbox and permissions", "2026-12-20": "Deployment script" },
  }),
  assignment("pms", "b", [112, 7.6, 8.4], ["Billing", "Invoice export"], [14, 7.5, 8.5, "Invoice wizard and filters"]),
  assignment("pms", "c", [86, 7.9, 8.8], ["Time log", "Comments"], [7, 8, 9, "Time log and comment fixes"]),
  assignment("pms", "d", [74, 6.3, 7.9], ["Dashboards", "Saved views"], [5, 6, 8, "Focus columns, saved views"]),
  assignment("pms", "e", [31, 7.2, 5.8], ["Chat integration", "Login sessions"], [3, 7.5, 4, "Single sign-on for chat"]),
  assignment("pms", "k", [20, 7.4, 8.1], ["Dashboard widgets"]),
  assignment("pms", "l", [13, 7.0, 8.0], ["Report export"]),
  assignment("erp", "a", [20, 8.1, 8.2], ["Attendance reports"], undefined, { weekly: [10, 10, 0] }),
  assignment("erp", "f", [140, 7.3, 8.3], ["Payroll runs", "Payslips"], [13, 7.5, 8.5, "Payroll API changes"]),
  assignment("erp", "g", [96, 7.0, 8.2], ["Leave balances", "Leave approval"], [9, 7, 8.5, "Leave API changes"]),
  assignment("erp", "h", [62, 6.9, 7.8], ["Attendance import", "Shift rules"], [5, 7.1, 8.2, "Payroll validation"]),
  assignment("mobile", "i", [90, 7.9, 8.6], ["Notifications", "Task screen"], [8, 8, 8.7, "Push notifications"]),
  assignment("mobile", "j", [52, 7.6, 8.3], ["Login", "Task list"], [4, 7.6, 8.5, "Login screen"]),
];

const LATEST_DATE = "2026-12-22";

// Working days (Sunday to Thursday) from 1 to 21 December 2026, five in each week.
const earlierDays = [1, 2, 3, 6, 7, 8, 9, 10, 13, 14, 15, 16, 17, 20, 21].map(
  (day) => `2026-12-${String(day).padStart(2, "0")}`,
);

/** Splits a total into whole numbers that differ by at most one. */
const share = (total: number, parts: number, index: number) =>
  Math.floor(total / parts) + (index < total % parts ? 1 : 0);

/** Spreads each monthly total over the days so the daily records add up to it. */
function toDailyRecords(item: Assignment): DailyRecord[] {
  const { productId, developerId, month, latest, earlierWork, weekly, workOn } = item;
  const remaining = month.commits - (latest?.commits ?? 0);
  const score = (key: "quality" | "security") =>
    (month[key] * month.commits - (latest ? latest[key] * latest.commits : 0)) / remaining;

  const records: DailyRecord[] = earlierDays.map((date, index) => ({
    date,
    productId,
    developerId,
    commits: weekly
      ? share(weekly[Math.floor(index / 5)], 5, index % 5)
      : share(remaining, earlierDays.length, index),
    work: workOn?.[date] ?? earlierWork[index % earlierWork.length],
    quality: score("quality"),
    security: score("security"),
  }));

  if (latest) records.push({ date: LATEST_DATE, productId, developerId, ...latest });
  return records.filter((record) => record.commits > 0);
}

export const dailyRecords: DailyRecord[] = assignments.flatMap(toDailyRecords);

export const securityAlerts: SecurityAlert[] = [
  {
    id: "alert-5",
    date: "2026-12-22",
    productId: "pms",
    developerId: "e",
    severity: "Critical",
    issue: "Login token sent in URL",
    fix: "Send a short-lived, one-time code instead of the access token. The other app exchanges it on its server.",
    status: "Open",
  },
  {
    id: "alert-4",
    date: "2026-12-18",
    productId: "pms",
    developerId: "e",
    severity: "High",
    issue: "Framework version has a known advisory",
    fix: "Upgrade to a patched version, run the build and test, then deploy.",
    status: "In progress",
  },
  {
    id: "alert-3",
    date: "2026-12-14",
    productId: "erp",
    developerId: "h",
    severity: "High",
    issue: "API endpoint without permission check",
    fix: "Check the user's role on the server before returning data. Add a test for a user without access.",
    status: "Open",
  },
  {
    id: "alert-2",
    date: "2026-12-09",
    productId: "pms",
    developerId: "e",
    severity: "Medium",
    issue: "Build ignores lockfile",
    fix: "Copy the lockfile into the build and install with the frozen lockfile option.",
    status: "Open",
  },
  {
    id: "alert-1",
    date: "2026-12-05",
    productId: "erp",
    developerId: "f",
    severity: "Medium",
    issue: "Verbose error message shown to user",
    fix: "Show a general message to the user and keep the details in the server log only.",
    status: "Fixed",
  },
];

export const settings = {
  organisation: "Mediusware",
  workspace: "MW CodePulse",
  timeZone: "Asia/Dhaka (UTC+6)",
};
