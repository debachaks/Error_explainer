import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Presenter mode: whoever opens /presenter?key=<PRESENTER_KEY> gets an
// httpOnly cookie that (1) shows which version an answer came from, (2)
// unlocks predictions and the reveal before ratings close, and (3) allows
// approving the agent's suggestions on the Ship screen. Raters never see the
// version or the predictions, so neither can bias their ratings.

export const PRESENTER_COOKIE = "ee_presenter";

export function presenterToken(): string | null {
  const key = process.env.PRESENTER_KEY;
  return key ? createHash("sha256").update(`ee:${key}`).digest("hex") : null;
}

export function keyMatches(candidate: string | null): boolean {
  const key = process.env.PRESENTER_KEY;
  if (!key || !candidate) return false;
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(key).digest();
  return timingSafeEqual(a, b);
}

export async function isPresenter(): Promise<boolean> {
  const token = presenterToken();
  const got = (await cookies()).get(PRESENTER_COOKIE)?.value;
  if (!token || !got || got.length !== token.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(token));
}

export function revealOpen(): boolean {
  return process.env.REVEAL_OPEN === "true";
}

export async function canSeeResults(): Promise<boolean> {
  return revealOpen() || (await isPresenter());
}
