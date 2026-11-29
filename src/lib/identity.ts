import "server-only";
import { cookies } from "next/headers";
import type { UserTypeId } from "./config";

// Each browser gets one random, unguessable Flagsmith identity PER USER TYPE.
// Flagsmith buckets deterministically on the identity key, so a person keeps
// the same version for every error they rate. Keeping identities separate per
// type means a person who switches type never carries exposures or
// conversions from one experiment into another.

const COOKIE = "ee_ids";
const MAX_AGE = 60 * 60 * 24 * 90;

type IdMap = Partial<Record<UserTypeId, string>>;

async function readMap(): Promise<IdMap> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as IdMap;
    return typeof parsed === "object" && parsed ? parsed : {};
  } catch {
    return {};
  }
}

export async function getIdentity(type: UserTypeId): Promise<string | null> {
  const id = (await readMap())[type];
  return id && /^ee_[0-9a-f-]{36}$/.test(id) ? id : null;
}

export async function getOrCreateIdentity(type: UserTypeId): Promise<string> {
  const existing = await getIdentity(type);
  if (existing) return existing;
  const map = await readMap();
  const id = `ee_${crypto.randomUUID()}`;
  map[type] = id;
  (await cookies()).set(COOKIE, JSON.stringify(map), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE,
    path: "/",
  });
  return id;
}
