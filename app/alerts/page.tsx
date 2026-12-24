import type { Metadata } from "next";
import { AlertsView } from "@/components/alerts-view";
import { PageHeader } from "@/components/ui";
import { getProducts, getSecurityAlerts } from "@/lib/data";

export const metadata: Metadata = { title: "Security Alerts · MW CodePulse" };

export default async function Page() {
  const [alerts, products] = await Promise.all([getSecurityAlerts(), getProducts()]);

  return (
    <>
      <PageHeader title="Security Alerts" subtitle="Problems found in commits" />
      <AlertsView alerts={alerts} products={products} />
    </>
  );
}
