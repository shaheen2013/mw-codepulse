import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { Nav, NavLinks } from "@/components/nav";
import { isSampleData } from "@/lib/data";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MW CodePulse",
  description: "Engineering report dashboard",
  // Anyone with the link can open it, but search engines should not list it.
  robots: { index: false, follow: false },
};

async function SampleLabel() {
  return (await isSampleData()) && <span className="sample-label">Sample data</span>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={inter.className}>
      <body>
        <aside className="sidebar">
          <div className="brand">
            <strong>MW CodePulse</strong>
            <span>Mediusware</span>
          </div>
          <Suspense fallback={<NavLinks />}>
            <Nav />
          </Suspense>
        </aside>
        <main>
          <Suspense>
            <SampleLabel />
          </Suspense>
          {children}
        </main>
      </body>
    </html>
  );
}
