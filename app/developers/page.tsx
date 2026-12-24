import type { Metadata } from "next";
import { DevelopersView } from "@/components/developers-view";
import { PageHeader } from "@/components/ui";
import { getDeveloperOverview, getPeriods, getProducts } from "@/lib/data";
import { monthName } from "@/lib/format";

export const metadata: Metadata = { title: "Developers · MW CodePulse" };

export default async function Page({ searchParams }: PageProps<"/developers">) {
  const params = await searchParams;
  const [products, { months }] = await Promise.all([getProducts(), getPeriods()]);

  const month = months.find((m) => m === params.month) ?? months[0];
  const productId = products.find((p) => p.id === params.product)?.id;
  const developers = await getDeveloperOverview(month, productId);

  return (
    <>
      <PageHeader
        title="Developers"
        subtitle={`${monthName(month)}. Click a developer to open their page`}
      />
      <DevelopersView
        developers={developers}
        products={products}
        months={months}
        month={month}
        product={productId ?? "all"}
      />
    </>
  );
}
