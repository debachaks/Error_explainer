import Link from "next/link";
import type { ReactNode } from "react";

export function Eyebrow({ children, tone = "faint" }: { children: ReactNode; tone?: "faint" | "why" }) {
  return (
    <div className={`text-xs font-medium tracking-[0.04em] uppercase ${tone === "why" ? "text-why" : "text-faint"}`}>
      {children}
    </div>
  );
}

export function PageTitle({ children, size = "md" }: { children: ReactNode; size?: "md" | "lg" }) {
  return (
    <h1
      className={`m-0 font-display font-extrabold tracking-[-0.02em] text-pretty ${
        size === "lg" ? "text-[34px] leading-[1.1] sm:text-[44px]" : "text-[28px] leading-[1.12] sm:text-[36px]"
      }`}
    >
      {children}
    </h1>
  );
}

export function PrimaryLink({ href, children, small }: { href: string; children: ReactNode; small?: boolean }) {
  return (
    <Link
      href={href}
      className={`rounded-lg bg-brand font-semibold text-white no-underline hover:bg-brand-dark hover:text-white hover:no-underline ${
        small ? "rounded-md px-4 py-[9px] text-[13px]" : "px-5 py-3 text-[15px]"
      }`}
    >
      {children}
    </Link>
  );
}

export function VersionChip({ isWhy, children }: { isWhy: boolean; children: ReactNode }) {
  return (
    <span
      className={`self-start rounded-full px-3 py-[5px] text-[15px] font-semibold ${
        isWhy ? "bg-why-soft text-why" : "bg-fix-soft text-fix"
      }`}
    >
      {children}
    </span>
  );
}

export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-[14px] border border-line bg-card p-6">
      <div className="text-[15px] font-semibold">{title}</div>
      {children && <div className="text-sm leading-relaxed text-muted">{children}</div>}
    </div>
  );
}

export function LockIcon() {
  return (
    <div className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-md bg-ink">
      <div className="h-2 w-2.5 rounded-[2px] bg-paper" />
    </div>
  );
}
