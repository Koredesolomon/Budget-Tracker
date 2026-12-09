import { and, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { alertKeys, banks, rules, transactions } from "@/db/schema";
import { hashKey, parseAlert } from "@/lib/alerts";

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

  // Ignore the same text arriving twice within 5 minutes (a Shortcut firing twice).
  const since = new Date(Date.now() - 5 * 60_000);
  const dup = await db
    .select({ id: transactions.id })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.merchant, parsed.text), eq(transactions.amountKobo, parsed.amountKobo), gte(transactions.createdAt, since)))
    .limit(1);
  if (dup.length) return Response.json({ ok: true, duplicate: true });

  const [bank] = parsed.bank ? await db.select().from(banks).where(and(eq(banks.userId, userId), eq(banks.name, parsed.bank))).limit(1) : [];
  const userRules = await db.select().from(rules).where(eq(rules.userId, userId));
  const lower = parsed.text.toLowerCase();
  const rule = parsed.kind === "expense" ? userRules.find((r) => lower.includes(r.keyword.toLowerCase())) : undefined;

  const [row] = await db
    .insert(transactions)
    .values({
      userId,
      kind: parsed.kind,
      amountKobo: parsed.amountKobo,
      merchant: parsed.text,
      bankId: bank?.id ?? null,
      categoryId: rule?.categoryId ?? null,
      needsReview: !rule, // a matching rule means no review needed
    })
    .returning({ id: transactions.id });
  return Response.json({ ok: true, id: row.id, kind: parsed.kind, needsReview: !rule }, { status: 201 });
}
