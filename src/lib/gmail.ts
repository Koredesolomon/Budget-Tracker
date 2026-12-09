import { eq } from "drizzle-orm";
import { db } from "@/db";
import { gmailConnections } from "@/db/schema";
import { parseAlert } from "@/lib/alerts";
import { decrypt } from "@/lib/crypto";
import { ingestAlert } from "@/lib/ingest";

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export const DEFAULT_SENDERS = "firstbank.com.ng,firstmonie,opay,xara";
const MIN_INTERVAL_MS = 60_000;

type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] };

const b64 = (s: string) => Buffer.from(s, "base64url").toString("utf8");

function collect(part: Part, type: string, out: string[]) {
  if (part.mimeType === type && part.body?.data) out.push(b64(part.body.data));
  for (const p of part.parts ?? []) collect(p, type, out);
}

export function htmlToText(html: string) {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8358;|&#x20A6;/gi, "₦")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*/g, "\n")
    .trim();
}

/** Plain text of an email, preferring text/plain and falling back to stripped HTML. */
export function messageText(payload: Part): string {
  const plain: string[] = [];
  collect(payload, "text/plain", plain);
  if (plain.join("").trim()) return plain.join("\n").trim();
  const html: string[] = [];
  collect(payload, "text/html", html);
  return htmlToText(html.join("\n"));
}

const header = (p: Part, name: string) => p.headers?.find((h) => h.name.toLowerCase() === name)?.value ?? "";

export function emailToAlert(payload: Part) {
  const subject = header(payload, "subject");
  const from = header(payload, "from");
  // Subject plus the opening of the body: disclaimers further down mention "credit" and "debit".
  const body = messageText(payload).replace(/\s+/g, " ").slice(0, 450);
  const parsed = parseAlert(`${subject}. ${body}`, from);
  return parsed ? { parsed, subject, from } : null;
}

async function refreshAccessToken(refreshToken: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.AUTH_GOOGLE_ID!,
      client_secret: process.env.AUTH_GOOGLE_SECRET!,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const j = (await res.json()) as { access_token?: string; error?: string };
  if (!res.ok || !j.access_token) throw new Error(j.error === "invalid_grant" ? "Gmail access expired or was revoked. Reconnect Gmail." : `Google token error: ${j.error ?? res.status}`);
  return j.access_token;
}

export type SyncResult = { ok: boolean; checked: number; saved: number; error?: string; skipped?: boolean };

export async function syncUser(userId: string, opts: { force?: boolean } = {}): Promise<SyncResult> {
  const [conn] = await db.select().from(gmailConnections).where(eq(gmailConnections.userId, userId)).limit(1);
  if (!conn) return { ok: false, checked: 0, saved: 0, error: "Gmail is not connected" };
  if (!opts.force && conn.lastSyncAt && Date.now() - conn.lastSyncAt.getTime() < MIN_INTERVAL_MS) return { ok: true, checked: 0, saved: 0, skipped: true };

  const startedAt = new Date();
  try {
    const token = await refreshAccessToken(decrypt(conn.refreshTokenEnc));
    const gm = (path: string) => fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, { headers: { authorization: `Bearer ${token}` } });

    const senders = conn.senders.split(",").map((s) => s.trim()).filter(Boolean);
    if (!senders.length) throw new Error("Add at least one bank sender to check");
    // First run looks back 3 days; later runs start an hour before the last sync to cover gaps.
    const after = Math.floor((conn.lastSyncAt ? conn.lastSyncAt.getTime() - 3_600_000 : Date.now() - 3 * 86_400_000) / 1000);
    const q = `from:(${senders.join(" OR ")}) after:${after}`;
    const list = await gm(`messages?maxResults=50&q=${encodeURIComponent(q)}`);
    if (!list.ok) throw new Error(`Gmail list failed (${list.status})`);
    const ids: string[] = ((await list.json()) as { messages?: { id: string }[] }).messages?.map((m) => m.id) ?? [];

    let saved = 0;
    for (const id of ids) {
      const r = await gm(`messages/${id}?format=full`);
      if (!r.ok) continue;
      const msg = (await r.json()) as { payload: Part; internalDate?: string };
      const found = emailToAlert(msg.payload);
      if (!found) continue;
      const label = `${found.subject || "Email alert"} · ${found.parsed.text.replace(found.subject, "").replace(/^[.\s]+/, "").slice(0, 120)}`.slice(0, 220);
      const res = await ingestAlert(userId, found.parsed, {
        sourceId: `gmail:${id}`,
        occurredAt: msg.internalDate ? new Date(Number(msg.internalDate)) : undefined,
        label,
      });
      if (res.status === "saved") saved++;
    }
    await db.update(gmailConnections).set({ lastSyncAt: startedAt, lastError: null }).where(eq(gmailConnections.userId, userId));
    return { ok: true, checked: ids.length, saved };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await db.update(gmailConnections).set({ lastSyncAt: startedAt, lastError: error.slice(0, 300) }).where(eq(gmailConnections.userId, userId));
    return { ok: false, checked: 0, saved: 0, error };
  }
}

export async function syncAll() {
  const rows = await db.select({ userId: gmailConnections.userId }).from(gmailConnections);
  let saved = 0;
  for (const { userId } of rows) saved += (await syncUser(userId)).saved;
  return { users: rows.length, saved };
}
