import { count, sql } from "drizzle-orm";
import { db } from "@/db";
import { banks, categories, transactions } from "@/db/schema";

// Public liveness check: proves the app can reach Neon and the schema exists.
export async function GET() {
  try {
    const [{ now }] = await db.execute<{ now: string }>(sql`select now()::text as now`).then((r) => r.rows);
    const [b] = await db.select({ n: count() }).from(banks);
    const [c] = await db.select({ n: count() }).from(categories);
    const [t] = await db.select({ n: count() }).from(transactions);
    return Response.json({ ok: true, now, banks: b.n, categories: c.n, transactions: t.n });
  } catch (e) {
    return Response.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
