import type { Metadata } from "next";
import Link from "next/link";
import { AlertsView } from "@/components/alerts-view";
import { PageHeader } from "@/components/ui";
import { getProducts, getSecurityAlerts } from "@/lib/data";
import { longDate, monthName } from "@/lib/format";

export const metadata: Metadata = { title: "Security Alerts · MW CodePulse" };

export default async function Page({ searchParams }: PageProps<"/alerts">) {
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : "";
  };
  const [all, products] = await Promise.all([getSecurityAlerts(), getProducts()]);

  // The report links here with a day or a month, and maybe one developer.
  const period = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/.test(read("period"))
    ? read("period")
    : "";
  const developer = read("developer");
  const product = products.find((p) => p.id === read("product"))?.id ?? "all";
  const alerts = all.filter(
    (a) => a.date.startsWith(period) && (!developer || a.developerId === developer),
  );
  const filtered = Boolean(period || developer);
  const when = period ? (period.length === 7 ? monthName(period) : longDate(period)) : "";

  return (
    <>
      <PageHeader
        title="Security Alerts"
        subtitle={when ? `Found in ${when}` : "Problems found in commits"}
      />
      {filtered && (
        <p className="back">
          <Link href="/alerts">Show all open alerts</Link>
        </p>
      )}
      <AlertsView
        key={`${period}-${developer}-${product}`}
        alerts={alerts}
        products={products}
        initialProduct={product}
      />
    </>
  );
}
