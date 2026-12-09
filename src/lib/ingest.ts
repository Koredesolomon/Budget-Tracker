import { and, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { banks, rules, transactions } from "@/db/schema";
import type { ParsedAlert } from "@/lib/alerts";

/**
 * Saves a parsed alert for a user. Used by the SMS endpoint and the Gmail sync.
 * Returns "duplicate" when the same source id, or the same text within 5 minutes, was already saved.
 */
export async function ingestAlert(
  userId: string,
  parsed: ParsedAlert,
  opts: { sourceId?: string; occurredAt?: Date; label?: string } = {},
): Promise<{ status: "saved"; id: string; needsReview: boolean } | { status: "duplicate" }> {
  const merchant = opts.label ?? parsed.text;

  if (opts.sourceId) {
    const same = await db.select({ id: transactions.id }).from(transactions).where(and(eq(transactions.userId, userId), eq(transactions.sourceId, opts.sourceId))).limit(1);
    if (same.length) return { status: "duplicate" };
  } else {
    const since = new Date(Date.now() - 5 * 60_000);
    const dup = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.merchant, merchant), eq(transactions.amountKobo, parsed.amountKobo), gte(transactions.createdAt, since)))
      .limit(1);
    if (dup.length) return { status: "duplicate" };
  }

  const [bank] = parsed.bank ? await db.select().from(banks).where(and(eq(banks.userId, userId), eq(banks.name, parsed.bank))).limit(1) : [];
  const userRules = await db.select().from(rules).where(eq(rules.userId, userId));
  const lower = `${merchant} ${parsed.text}`.toLowerCase();
  const rule = parsed.kind === "expense" ? userRules.find((r) => lower.includes(r.keyword.toLowerCase())) : undefined;

  const inserted = await db
    .insert(transactions)
    .values({
      userId,
      kind: parsed.kind,
      amountKobo: parsed.amountKobo,
      merchant,
      bankId: bank?.id ?? null,
      categoryId: rule?.categoryId ?? null,
      needsReview: !rule,
      sourceId: opts.sourceId ?? null,
      occurredAt: opts.occurredAt ?? new Date(),
    })
    .onConflictDoNothing()
    .returning({ id: transactions.id });
  if (!inserted.length) return { status: "duplicate" };
  return { status: "saved", id: inserted[0].id, needsReview: !rule };
}
