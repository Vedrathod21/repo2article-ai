"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/", label: "Dashboard", icon: "◆" },
  { href: "/analyze", label: "Repository Analyzer", icon: "◇" },
  { href: "/opportunities", label: "Article Opportunities", icon: "○" },
  { href: "/history", label: "Repository History", icon: "▣" },
  { href: "/settings", label: "Settings", icon: "⚙" },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 shrink-0 border-r border-cd-border bg-cd-midnight/80 lg:block">
      <div className="flex h-full flex-col px-5 py-8">
        {/* Brand */}
        <div className="mb-10">
          <Link href="/" className="group block">
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-cd-gold">
              Cloud Dynasty
            </p>
            <h1 className="mt-1 font-heading text-2xl font-semibold tracking-tight text-cd-ivory group-hover:text-cd-silver transition-colors">
              Repo2Article
            </h1>
            <p className="mt-0.5 text-xs text-cd-muted">AI Content Intelligence</p>
          </Link>
        </div>

        {/* Nav */}
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                  active
                    ? "bg-cd-surface text-cd-ivory border border-cd-border"
                    : "text-cd-muted hover:text-cd-silver hover:bg-cd-surface/50"
                )}
              >
                <span className="w-4 text-center text-xs opacity-70">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="mt-auto border-t border-cd-border pt-6">
          <p className="font-mono text-[10px] uppercase tracking-widest text-cd-muted">
            Beyond Boundaries
          </p>
          <p className="mt-1 text-xs text-cd-platinum/60">Beyond Time.</p>
        </div>
      </div>
    </aside>
  );
}
