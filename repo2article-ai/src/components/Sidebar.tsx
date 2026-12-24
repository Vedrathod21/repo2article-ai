"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { CloudDynastyEmblem } from "./CloudDynastyEmblem";

const nav = [
  { href: "/", label: "Dashboard", num: "01" },
  { href: "/analyze", label: "Repository Analyzer", num: "02" },
  { href: "/repositories", label: "Repo Intelligence", num: "03" },
  { href: "/opportunities", label: "Article Opportunities", num: "04" },
  { href: "/studio", label: "Article Studio", num: "05" },
  { href: "/seo", label: "SEO Intelligence", num: "06" },
  { href: "/strategy", label: "Content Strategy", num: "07" },
  { href: "/history", label: "Repository History", num: "08" },
  { href: "/changes", label: "Change Intelligence", num: "09" },
  { href: "/reports", label: "Reports & Graph", num: "10" },
  { href: "/settings", label: "Settings", num: "11" },
];

export function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = (onNavigate?: () => void) => (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto" aria-label="Primary navigation">
      {nav.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "cd-nav-link flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] tracking-[0.01em] transition-colors",
              active
                ? "cd-nav-link-active bg-cd-surface/90 text-cd-ivory border border-cd-platinum/25"
                : "text-cd-muted hover:text-cd-silver hover:bg-cd-surface/40 border border-transparent"
            )}
          >
            <span
              className={cn(
                "w-5 font-mono text-[10px]",
                active ? "text-cd-gold" : "text-cd-muted/70"
              )}
            >
              {item.num}
            </span>
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-cd-border bg-cd-midnight/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <CloudDynastyEmblem size={26} />
          <div className="flex items-baseline gap-1.5">
            <span className="font-heading text-xl font-semibold tracking-wide text-cd-silver">
              Repo2Article
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-cd-gold">
              CD
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="rounded-lg border border-cd-border bg-cd-surface px-3 py-1.5 font-mono text-xs text-cd-silver"
        >
          {mobileOpen ? "Close" : "Menu"}
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu backdrop"
            className="absolute inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-72 flex-col border-r border-cd-border bg-cd-midnight px-5 py-6">
            <div className="mb-6 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <CloudDynastyEmblem size={30} />
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-cd-gold">
                    Cloud Dynasty
                  </p>
                  <h1 className="mt-0.5 font-heading text-2xl font-semibold text-cd-ivory">
                    Repo2Article
                  </h1>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded px-2 py-1 text-xs text-cd-muted hover:text-cd-ivory"
                aria-label="Close navigation menu"
              >
                ✕
              </button>
            </div>
            {navLinks(() => setMobileOpen(false))}
            <div className="mt-6 border-t border-cd-border pt-4">
              <p className="font-mono text-[10px] uppercase tracking-widest text-cd-muted">
                Evidence-Based
              </p>
              <p className="mt-1 text-xs text-cd-platinum/60">Code → Articles → SEO</p>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-cd-platinum/15 bg-cd-midnight/85 backdrop-blur-md lg:block">
        <div className="sticky top-0 flex h-screen flex-col px-5 py-7">
          <div className="mb-8">
            <Link href="/" className="group flex items-center gap-3">
              <CloudDynastyEmblem size={36} className="shrink-0" />
              <div className="min-w-0">
                <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-cd-gold">
                  Cloud Dynasty
                </p>
                <h1 className="mt-0.5 truncate font-heading text-2xl font-semibold tracking-tight text-cd-silver transition-colors group-hover:text-cd-ivory">
                  Repo2Article
                </h1>
              </div>
            </Link>
            <p className="mt-2.5 font-display text-sm italic text-cd-platinum/80">
              AI Content Intelligence
            </p>
          </div>

          {navLinks()}

          <div className="mt-6 border-t border-cd-border pt-5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-cd-muted">
              Beyond Boundaries
            </p>
            <p className="mt-1 text-xs text-cd-platinum/60">Beyond Time.</p>
          </div>
        </div>
      </aside>
    </>
  );
}
