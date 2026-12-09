import { eq } from "drizzle-orm";
import { db } from "@/db";
import { alertKeys } from "@/db/schema";
import { hashKey, parseAlert } from "@/lib/alerts";
import { ingestAlert } from "@/lib/ingest";

// Called by an iPhone Shortcut: POST the SMS text with `Authorization: Bearer <key>`.
// Accepts text/plain, or JSON like {"message": "...", "sender": "FirstBank"}.
export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const key = auth.startsWith("Bearer ") ? auth.slice(7).trim() : (req.headers.get("x-api-key") ?? "");
  if (!key) return Response.json({ error: "Missing key" }, { status: 401 });

  const [owner] = await db.select().from(alertKeys).where(eq(alertKeys.keyHash, hashKey(key))).limit(1);
  if (!owner) return Response.json({ error: "Invalid key" }, { status: 401 });
  const userId = owner.userId;

  const body = (await req.text()).slice(0, 4000);
  let message = body;
  let sender: string | null = new URL(req.url).searchParams.get("sender");
  if ((req.headers.get("content-type") ?? "").includes("json")) {
    try {
      const j = JSON.parse(body);
      message = String(j.message ?? j.text ?? "");
      sender = j.sender ? String(j.sender) : sender;
    } catch {
      return Response.json({ error: "Bad JSON" }, { status: 400 });
    }
  }

  const parsed = parseAlert(message, sender);
  if (!parsed) return Response.json({ error: "No amount found in message" }, { status: 422 });

  const result = await ingestAlert(userId, parsed);
  if (result.status === "duplicate") return Response.json({ ok: true, duplicate: true });
  return Response.json({ ok: true, id: result.id, kind: parsed.kind, needsReview: result.needsReview }, { status: 201 });
}
