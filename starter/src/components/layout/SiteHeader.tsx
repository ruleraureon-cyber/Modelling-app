import Link from "next/link";
import { site } from "@/config/site";
import { MobileNav } from "./MobileNav";

/** Server component; only the mobile menu toggle is client-side. */
export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-border/60 bg-bg/80 backdrop-blur">
      <div className="container-content flex h-16 items-center justify-between gap-4">
        <Link href="/" className="font-display text-step-1 font-semibold no-underline">
          {site.name}
        </Link>
        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-6 text-step--1">
            {site.nav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="no-underline hover:underline">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <MobileNav items={site.nav} />
      </div>
    </header>
  );
}
