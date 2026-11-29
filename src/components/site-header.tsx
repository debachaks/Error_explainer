"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAnswering } from "@/lib/step-store";

const STEPS = [
  { label: "Start", href: "/" },
  { label: "Answer", href: "/" },
  { label: "Predictions", href: "/predictions" },
  { label: "Reveal", href: "/reveal" },
  { label: "Ship", href: "/ship" },
  { label: "Takeaway", href: "/takeaway" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const answering = useAnswering();
  const activeIndex =
    pathname === "/" ? (answering ? 1 : 0) : STEPS.findIndex((s, i) => i > 1 && pathname.startsWith(s.href));

  return (
    <header className="flex flex-wrap items-center justify-between gap-6 border-b border-line bg-card px-5 py-4 sm:px-8">
      <Link href="/" className="flex items-center gap-2.5 text-ink no-underline hover:text-ink hover:no-underline">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink font-mono text-[13px] font-semibold text-paper">
          !?
        </span>
        <span className="font-display text-[19px] leading-none font-extrabold tracking-[-0.01em]">Error Explainer</span>
      </Link>
      <nav className="flex flex-wrap gap-1" aria-label="Steps">
        {STEPS.map((s, i) => {
          const active = i === activeIndex;
          // "Answer" only exists once an answer is on screen.
          const disabled = i === 1 && !answering;
          const inner = (
            <>
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
                  active ? "bg-brand text-white" : "bg-chip text-muted"
                }`}
              >
                {i + 1}
              </span>
              <span className={active ? "font-semibold text-ink" : ""}>{s.label}</span>
            </>
          );
          const cls =
            "flex items-center gap-[7px] rounded-md px-2.5 py-1.5 text-[13px] font-medium text-muted no-underline hover:bg-hover hover:text-muted hover:no-underline";
          return disabled ? (
            <span key={s.label} className={`${cls} cursor-default opacity-60 hover:bg-transparent`} aria-disabled>
              {inner}
            </span>
          ) : (
            <Link key={s.label} href={s.href} className={cls} aria-current={active ? "step" : undefined}>
              {inner}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
