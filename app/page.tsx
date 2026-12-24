import { Suspense } from "react";
import { ReportFilters } from "@/components/report-filters";
import { ReportView } from "@/components/report-view";
import { PageHeader } from "@/components/ui";
import { getDeveloperProducts, getDevelopers, getPeriods, getProducts, getReport, isSampleData } from "@/lib/data";
import { RATINGS } from "@/lib/rating";
import { dateRange, longDate, monthName } from "@/lib/format";

const TITLE = "Performance Report";

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<PageHeader title={TITLE} subtitle="Loading…" />}>
      <ReportPage searchParams={searchParams} />
    </Suspense>
  );
}

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const isMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

async function ReportPage({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : "";
  };

  const [products, developers, worked, { latestDate, months }] = await Promise.all([
    getProducts(),
    getDevelopers(),
    getDeveloperProducts(),
    getPeriods(),
  ]);

  // With nothing in the URL, the latest day that has data is shown.
  const mode = read("mode") === "monthly" ? "monthly" : "daily";
  const date = isDate(read("date")) ? read("date") : latestDate;
  const month = isMonth(read("month")) ? read("month") : months[0];
  const productId = read("product") || "all";
  const product = products.find((p) => p.id === productId);
  const period = mode === "daily" ? date : month;
  const developerId = read("developer") || "all";
  const developer = developers.find((d) => d.id === developerId);
  const rating = RATINGS.find((r) => r === read("rating"));

  const report = await getReport({
    mode,
    period,
    productId: productId === "all" ? undefined : productId,
    developerId: developerId === "all" ? undefined : developerId,
    rating,
  });

  const alertsQuery = new URLSearchParams({
    period,
    ...(productId === "all" ? {} : { product: productId }),
    ...(developerId === "all" ? {} : { developer: developerId }),
  });

  const periodLabel =
    mode === "daily" ? longDate(date) : report ? dateRange(report.from, report.to) : monthName(month);
  const productLabel =
    product?.name ?? (productId === "all" ? "All products" : "Unknown product");
  const developerLabel = developer?.name ?? (developerId === "all" ? "" : "Unknown developer");
  const subtitle = [developerLabel, productLabel, rating && `${rating} only`, periodLabel].filter(Boolean).join(", ");
  const isSample = await isSampleData();

  return (
    <>
      <PageHeader title={TITLE} subtitle={subtitle} />
      <ReportFilters
        products={products}
        developers={developers}
        worked={worked}
        months={months}
        applied={{
          mode,
          date,
          month,
          product: product ? product.id : "all",
          developer: developer ? developer.id : "all",
          rating: rating ?? "all",
        }}
        report={report}
        subtitle={subtitle}
        isSample={isSample}
      />
      {report ? (
        <ReportView report={report} single={Boolean(product)} monthly={mode === "monthly"} rating={rating}
          alertsUrl={`/alerts?${alertsQuery}`}
        />
      ) : (
        <p className="card empty">No data for this selection.</p>
      )}
    </>
  );
}
