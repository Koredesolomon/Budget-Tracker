import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { gmailConnections } from "@/db/schema";
import { encrypt } from "@/lib/crypto";
import { DEFAULT_SENDERS, GMAIL_SCOPE, syncUser } from "@/lib/gmail";
import { originOf } from "@/lib/origin";

export async function GET(req: Request) {
  const origin = originOf(req);
  const back = (q: string) => NextResponse.redirect(`${origin}/settings?gmail=${q}`);
  const userId = (await auth())?.user?.id;
  if (!userId) return NextResponse.redirect(`${origin}/signin`);

  const url = new URL(req.url);
  const cookie = req.headers.get("cookie")?.match(/gmail_oauth_state=([^;]+)/)?.[1];
  if (url.searchParams.get("error")) return back("denied");
  const code = url.searchParams.get("code");
  if (!code || !cookie || cookie !== url.searchParams.get("state")) return back("state");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.AUTH_GOOGLE_ID!,
      client_secret: process.env.AUTH_GOOGLE_SECRET!,
      redirect_uri: `${origin}/api/gmail/callback`,
      grant_type: "authorization_code",
    }),
  });
  const tok = (await tokenRes.json()) as { access_token?: string; refresh_token?: string; scope?: string };
  if (!tokenRes.ok || !tok.access_token) return back("token");
  if (!tok.refresh_token || !tok.scope?.includes(GMAIL_SCOPE)) return back("scope");

  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${tok.access_token}` } });
  const email = ((await info.json()) as { email?: string }).email ?? "your Gmail";

  const row = { userId, email, refreshTokenEnc: encrypt(tok.refresh_token), senders: DEFAULT_SENDERS, lastSyncAt: null, lastError: null };
  await db.insert(gmailConnections).values(row).onConflictDoUpdate({ target: gmailConnections.userId, set: { email, refreshTokenEnc: row.refreshTokenEnc, lastSyncAt: null, lastError: null } });
  await syncUser(userId, { force: true });
  const res = back("connected");
  res.cookies.delete({ name: "gmail_oauth_state", path: "/api/gmail" });
  return res;
}
