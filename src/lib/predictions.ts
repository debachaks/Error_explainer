import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { UserTypeId, VariantKey } from "./config";

export interface PredictionRecord {
  generated_at: string;
  model: string;
  hypothesis: string;
  predictions: Record<UserTypeId, { pick: VariantKey; confidence: number; reason: string }>;
}

// predictions.json is written by `pnpm predict` and committed before the app
// is shared. Read at request time so the file in the deployment is the source.
export async function loadPredictions(): Promise<PredictionRecord | null> {
  try {
    const raw = await readFile(path.join(process.cwd(), "predictions.json"), "utf8");
    return JSON.parse(raw) as PredictionRecord;
  } catch {
    return null;
  }
}
