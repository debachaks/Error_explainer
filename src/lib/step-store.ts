"use client";

import { useSyncExternalStore } from "react";

// Tiny shared flag so the header can show "Answer" as the active step while
// the home page is displaying an answer (Start and Answer share one route).
let answering = false;
const listeners = new Set<() => void>();

export function setAnswering(value: boolean): void {
  if (answering === value) return;
  answering = value;
  listeners.forEach((l) => l());
}

export function useAnswering(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => answering,
    () => false,
  );
}
