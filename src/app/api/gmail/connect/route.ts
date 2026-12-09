import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { GMAIL_SCOPE } from "@/lib/gmail";
import { originOf } from "@/lib/origin";

// Starts a separate, read-only Gmail consent. Sign-in itself never asks for mail access.
export async function GET(req: Request) {
  if (!(await auth())?.user?.id) return NextResponse.redirect(new URL("/signin", originOf(req)));
  const state = randomBytes(24).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.AUTH_GOOGLE_ID!,
    redirect_uri: `${originOf(req)}/api/gmail/callback`,
    response_type: "code",
    scope: `openid email ${GMAIL_SCOPE}`,
    access_type: "offline",
    prompt: "consent",
    state,
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("gmail_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: originOf(req).startsWith("https"), path: "/api/gmail", maxAge: 600 });
  return res;
}
