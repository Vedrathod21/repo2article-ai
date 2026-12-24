import Link from "next/link";
import { CloudDynastyEmblem } from "./CloudDynastyEmblem";

/**
 * Monumental Cloud Dynasty Editorial Footer
 */
export function DynastyFooter() {
  return (
    <footer className="mt-16 border-t border-cd-border/70 bg-cd-midnight/50 px-6 py-12 lg:px-10">
      <div className="mx-auto max-w-container">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <CloudDynastyEmblem size={32} />
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
                Cloud Dynasty · Founding Manifesto
              </p>
            </div>
            <p className="mt-4 font-heading text-3xl font-light tracking-[0.14em] text-cd-silver md:text-4xl">
              CLOUD DYNASTY
            </p>
            <p className="mt-1 font-display text-lg italic text-cd-platinum">
              Beyond Boundaries. Beyond Time.
            </p>
          </div>

          <div className="flex flex-wrap gap-5 font-nav text-xs uppercase tracking-[0.18em] text-cd-muted">
            <Link href="/analyze" className="transition-colors hover:text-cd-gold">
              Analyzer
            </Link>
            <Link href="/repositories" className="transition-colors hover:text-cd-gold">
              Ecosystem
            </Link>
            <Link href="/studio" className="transition-colors hover:text-cd-gold">
              Studio
            </Link>
            <Link href="/reports" className="transition-colors hover:text-cd-gold">
              Vision & Graph
            </Link>
            <Link href="/settings" className="transition-colors hover:text-cd-gold">
              Settings
            </Link>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-cd-border/50 pt-5 text-[10px] font-mono uppercase tracking-[0.22em] text-cd-muted/80 sm:flex-row sm:items-center sm:justify-between">
          <span>Built on Vision · United by Purpose · Defined by Infinity</span>
          <span>Infinite Possibilities, One Eternal Dynasty</span>
        </div>
      </div>
    </footer>
  );
}
