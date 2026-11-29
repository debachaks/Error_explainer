import { after } from "next/server";
import { z } from "zod";
import { EVENTS, isUserType, type UserTypeId } from "@/lib/config";
import { flagsmithConfigured, getFlagsmith } from "@/lib/flagsmith";
import { getIdentity } from "@/lib/identity";

const Body = z.object({
  userType: z.string().refine(isUserType),
  kind: z.enum(["solved", "understood"]),
});

// Sends a conversion event to Flagsmith for the rater's identity. Flagsmith
// counts it only after that identity's first exposure, and both metrics use
// the "occurrence" aggregation (did this identity ever click it).
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request" }, { status: 400 });

  const identity = await getIdentity(parsed.data.userType as UserTypeId);
  if (!identity) {
    return Response.json({ error: "Ask about an error first." }, { status: 409 });
  }
  if (!flagsmithConfigured()) return Response.json({ ok: true, tracked: false });

  const fs = getFlagsmith();
  fs.trackEvent(EVENTS[parsed.data.kind], { identifier: identity });
  after(() => fs.flushEvents());
  return Response.json({ ok: true, tracked: true });
}
