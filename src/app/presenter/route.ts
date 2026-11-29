import { cookies } from "next/headers";
import { PRESENTER_COOKIE, keyMatches, presenterToken } from "@/lib/presenter";

// GET /presenter?key=...  turns presenter mode on; /presenter?off=1 turns it off.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  if (url.searchParams.has("off")) {
    jar.delete(PRESENTER_COOKIE);
    return Response.redirect(new URL("/", url), 303);
  }
  const token = presenterToken();
  if (!token || !keyMatches(url.searchParams.get("key"))) {
    return new Response("Wrong or missing presenter key.", { status: 403 });
  }
  jar.set(PRESENTER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 12,
    path: "/",
  });
  return Response.redirect(new URL("/predictions", url), 303);
}
