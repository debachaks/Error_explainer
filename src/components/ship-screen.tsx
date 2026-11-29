import { Suspense } from "react";
import { ShipList } from "@/components/ship-list";
import { Notice, PageTitle } from "@/components/ui";
import type { Mode } from "@/lib/flagsmith-admin";
import { canSeeResults, isPresenter } from "@/lib/presenter";
import { loadReveal } from "@/lib/reveal-data";

export function ShipScreen({ mode }: { mode: Mode }) {
  return (
    <div data-screen-label="05 Ship" className="mx-auto flex max-w-[900px] flex-col gap-7">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <div className="persona-ring h-[18px] w-[18px] rounded-full" />
          <span className="text-xs font-medium tracking-[0.04em] text-why uppercase">AI agent suggestions</span>
        </div>
        <PageTitle>Ship the winners</PageTitle>
        <p className="m-0 text-base leading-normal text-muted">
          The agent read the results and suggests what each kind of developer should see. Nothing changes until a person
          approves.
        </p>
      </div>
      <Suspense fallback={<div className="h-72 animate-pulse rounded-[14px] bg-sunk" />}>
        <Suggestions mode={mode} />
      </Suspense>
    </div>
  );
}

async function Suggestions({ mode }: { mode: Mode }) {
  const [open, presenter] = await Promise.all([canSeeResults(), isPresenter()]);
  if (!open) {
    return <Notice title="Suggestions appear when ratings close" />;
  }
  const data = await loadReveal({ mode });
  if (!data.configured) return <Notice title="Flagsmith is not connected">Set the Flagsmith admin keys.</Notice>;
  if (data.error) return <Notice title="Results unavailable">{data.error}</Notice>;
  return (
    <ShipList
      mode={mode}
      canApprove={presenter}
      items={data.suggestions.map((s) => ({
        type: s.type,
        label: s.label,
        title: s.title,
        reason: s.reason,
        action: s.action,
        approvable: s.approvable,
      }))}
    />
  );
}
