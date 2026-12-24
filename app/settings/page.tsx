import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Settings · MW CodePulse" };

export default async function Page() {
  const groups = await getSettings();

  return (
    <>
      <PageHeader title="Settings" subtitle="Read only. Nothing is saved yet." />
      {groups.map((group) => (
        <section className="card" key={group.title}>
          <h2>{group.title}</h2>
          <dl className="settings">
            {group.items.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  );
}
