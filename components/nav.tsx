"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Daily / Monthly Report" },
  { href: "/developers", label: "Developers" },
  { href: "/alerts", label: "Security Alerts" },
  { href: "/settings", label: "Settings" },
];

export function NavLinks({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Main">
      {links.map(({ href, label }) => {
        const active = href === "/" ? pathname === "/" : pathname?.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Nav() {
  return <NavLinks pathname={usePathname()} />;
}
