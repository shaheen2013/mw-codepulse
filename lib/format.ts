// Dates are plain calendar days, so they are always formatted in UTC.
function format(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export const shortDate = (date: string) =>
  format(date, { day: "numeric", month: "short", year: "numeric" });

export const dayMonth = (date: string) => format(date, { day: "numeric", month: "short" });

/** Such as "Fri 18". */
export const weekDay = (date: string) =>
  `${format(date, { weekday: "short" })} ${Number(date.slice(8))}`;

export const longDate = (date: string) =>
  `${format(date, { weekday: "long" })}, ${format(date, { day: "numeric", month: "long", year: "numeric" })}`;

export const monthName = (month: string) =>
  format(`${month}-01`, { month: "long", year: "numeric" });

export function dateRange(from: string, to: string) {
  const full = { day: "numeric", month: "long", year: "numeric" } as const;
  const end = format(to, full);
  if (from === to) return end;
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${sameMonth ? Number(from.slice(8)) : format(from, full)} to ${end}`;
}

/** Such as "12:33–20:28", or "18:10" for a single commit. */
export function timeSpan(first?: string, last?: string) {
  if (!first || !last) return "Not recorded";
  return first === last ? first : `${first}–${last}`;
}

export function initials(name: string) {
  const words = name.split(" ").filter(Boolean);
  // "Developer A" in the sample data is shown as "A".
  const used = words[0] === "Developer" ? words.slice(1) : words;
  return used.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** 1234567 as "1.2M". */
export const shortNumber = (value: number) => compact.format(value);

const minuteOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Minutes between two HH:MM times, for sorting. -1 when they are not recorded. */
export const spanMinutes = (first?: string, last?: string) =>
  first && last ? minuteOf(last) - minuteOf(first) : -1;
