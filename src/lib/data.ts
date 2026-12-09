import { connection } from "next/server";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { banks, budgets, categories, transactions } from "@/db/schema";

export const DEFAULT_CATEGORIES: [string, number][] = [
  ["Food", 60_000],
  ["Transport", 30_000],
  ["Data and airtime", 10_000],
  ["Bills", 60_000],
  ["Rent", 250_000],
  ["Savings", 100_000],
  ["Bank charges", 3_000],
  ["Other", 30_000],
];
export const DEFAULT_BANKS = ["FirstBank", "OPay", "Xara"];
export const DEFAULT_CAP = 600_000;

export async function requireUserId() {
  // Per-request data: opt out of prerendering before auth() touches crypto.
  await connection();
  const session = await auth();
  const id = session?.user?.id;
  if (!id) throw new Error("Not signed in");
  return id;
}

/** First visit: create the starter categories, banks and budgets from the design. */
export async function ensureDefaults(userId: string) {
  const existing = await db.select({ id: categories.id }).from(categories).where(eq(categories.userId, userId)).limit(1);
  if (existing.length) return;
  const cats = await db
    .insert(categories)
    .values(DEFAULT_CATEGORIES.map(([name]) => ({ userId, name })))
    .onConflictDoNothing()
    .returning();
  await db.insert(banks).values(DEFAULT_BANKS.map((name) => ({ userId, name }))).onConflictDoNothing();
  const limits = new Map(DEFAULT_CATEGORIES);
  await db
    .insert(budgets)
    .values([
      { userId, categoryId: null, limitKobo: DEFAULT_CAP * 100 },
      ...cats.map((c) => ({ userId, categoryId: c.id, limitKobo: (limits.get(c.name) ?? 0) * 100 })),
    ])
    .onConflictDoNothing();
}

export function monthRange(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return { start, end, day: now.getDate(), daysInMonth };
}

export async function getCategories(userId: string) {
  return db.select().from(categories).where(eq(categories.userId, userId)).orderBy(categories.name);
}
export async function getBanks(userId: string) {
  return db.select().from(banks).where(eq(banks.userId, userId)).orderBy(banks.name);
}

export async function getMonthSummary(userId: string) {
  const { start, end } = monthRange();
  const inMonth = and(eq(transactions.userId, userId), gte(transactions.occurredAt, start), lt(transactions.occurredAt, end));

  const [totals] = await db
    .select({
      spent: sql<number>`coalesce(sum(case when ${transactions.kind}='expense' then ${transactions.amountKobo} end),0)::int`,
      income: sql<number>`coalesce(sum(case when ${transactions.kind}='income' then ${transactions.amountKobo} end),0)::int`,
    })
    .from(transactions)
    .where(inMonth);

  const byCategory = await db
    .select({ categoryId: transactions.categoryId, spent: sql<number>`sum(${transactions.amountKobo})::int` })
    .from(transactions)
    .where(and(inMonth, eq(transactions.kind, "expense")))
    .groupBy(transactions.categoryId);

  const byBank = await db
    .select({ bankId: transactions.bankId, spent: sql<number>`sum(${transactions.amountKobo})::int` })
    .from(transactions)
    .where(and(inMonth, eq(transactions.kind, "expense")))
    .groupBy(transactions.bankId);

  const [rev] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.needsReview, true)));

  const budgetRows = await db.select().from(budgets).where(eq(budgets.userId, userId));
  const cap = budgetRows.find((b) => b.categoryId === null)?.limitKobo ?? 0;

  return {
    spent: totals.spent,
    income: totals.income,
    cap,
    reviewCount: rev.n,
    spentByCategory: new Map(byCategory.map((r) => [r.categoryId, r.spent])),
    spentByBank: new Map(byBank.map((r) => [r.bankId, r.spent])),
    limitByCategory: new Map(budgetRows.filter((b) => b.categoryId).map((b) => [b.categoryId as string, b.limitKobo])),
  };
}

export async function getTransactions(userId: string, opts: { bankId?: string; q?: string; limit?: number } = {}) {
  const conds = [eq(transactions.userId, userId)];
  if (opts.bankId) conds.push(eq(transactions.bankId, opts.bankId));
  if (opts.q) {
    const like = `%${opts.q}%`;
    conds.push(sql`(${transactions.merchant} ilike ${like} or ${transactions.note} ilike ${like} or ${categories.name} ilike ${like})`);
  }
  return db
    .select({
      id: transactions.id,
      kind: transactions.kind,
      amountKobo: transactions.amountKobo,
      merchant: transactions.merchant,
      note: transactions.note,
      needsReview: transactions.needsReview,
      occurredAt: transactions.occurredAt,
      bank: banks.name,
      category: categories.name,
    })
    .from(transactions)
    .leftJoin(banks, eq(transactions.bankId, banks.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(...conds))
    .orderBy(desc(transactions.occurredAt))
    .limit(opts.limit ?? 100);
}

export async function getReviewItems(userId: string) {
  return db
    .select({
      id: transactions.id,
      kind: transactions.kind,
      amountKobo: transactions.amountKobo,
      merchant: transactions.merchant,
      occurredAt: transactions.occurredAt,
      bank: banks.name,
    })
    .from(transactions)
    .leftJoin(banks, eq(transactions.bankId, banks.id))
    .where(and(eq(transactions.userId, userId), eq(transactions.needsReview, true)))
    .orderBy(desc(transactions.occurredAt));
}

// ---- Recap: half-month periods (1st–14th and 15th–end) ----

export type Period = { key: string; start: Date; end: Date; label: string; endsOn: Date };

function makePeriod(year: number, month: number, half: 1 | 2): Period {
  const start = new Date(year, month, half === 1 ? 1 : 15);
  const end = half === 1 ? new Date(year, month, 15) : new Date(year, month + 1, 1);
  const lastDay = new Date(end.getTime() - 1);
  const mon = start.toLocaleDateString("en-GB", { month: "short" });
  return {
    key: `${year}-${String(month + 1).padStart(2, "0")}-${half}`,
    start,
    end,
    endsOn: end,
    label: `${start.getDate()}–${lastDay.getDate()} ${mon}`,
  };
}

export function parsePeriodKey(key: string | undefined): Period | null {
  const m = key?.match(/^(\d{4})-(\d{2})-([12])$/);
  if (!m) return null;
  return makePeriod(Number(m[1]), Number(m[2]) - 1, Number(m[3]) as 1 | 2);
}

export function previousPeriod(p: Period): Period {
  const half = p.start.getDate() === 1 ? 2 : 1;
  const d = half === 2 ? new Date(p.start.getFullYear(), p.start.getMonth() - 1, 1) : p.start;
  return makePeriod(d.getFullYear(), d.getMonth(), half as 1 | 2);
}

/** The latest completed period, and the one in progress. */
export function currentPeriods(now = new Date()) {
  const inProgress = makePeriod(now.getFullYear(), now.getMonth(), now.getDate() < 15 ? 1 : 2);
  return { completed: previousPeriod(inProgress), inProgress };
}

async function periodTotals(userId: string, p: Period) {
  const range = and(eq(transactions.userId, userId), gte(transactions.occurredAt, p.start), lt(transactions.occurredAt, p.end));
  const [t] = await db
    .select({
      spent: sql<number>`coalesce(sum(case when ${transactions.kind}='expense' then ${transactions.amountKobo} end),0)::int`,
      income: sql<number>`coalesce(sum(case when ${transactions.kind}='income' then ${transactions.amountKobo} end),0)::int`,
      transfers: sql<number>`count(*) filter (where ${transactions.kind}='transfer')::int`,
      review: sql<number>`count(*) filter (where ${transactions.needsReview})::int`,
    })
    .from(transactions)
    .where(range);
  return { range, ...t };
}

export async function getRecap(userId: string, p: Period) {
  const { range, ...totals } = await periodTotals(userId, p);
  const prev = await periodTotals(userId, previousPeriod(p));
  const expenses = and(range, eq(transactions.kind, "expense"));

  const topCategories = await db
    .select({ name: sql<string>`coalesce(${categories.name}, 'Uncategorised')`, spent: sql<number>`sum(${transactions.amountKobo})::int` })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(expenses)
    .groupBy(categories.name)
    .orderBy(desc(sql`sum(${transactions.amountKobo})`))
    .limit(5);

  const perBank = await db
    .select({ name: sql<string>`coalesce(${banks.name}, 'No bank')`, spent: sql<number>`sum(${transactions.amountKobo})::int` })
    .from(transactions)
    .leftJoin(banks, eq(transactions.bankId, banks.id))
    .where(expenses)
    .groupBy(banks.name)
    .orderBy(desc(sql`sum(${transactions.amountKobo})`));

  const largest = await db
    .select({
      id: transactions.id,
      merchant: transactions.merchant,
      amountKobo: transactions.amountKobo,
      bank: banks.name,
      category: categories.name,
    })
    .from(transactions)
    .leftJoin(banks, eq(transactions.bankId, banks.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(expenses)
    .orderBy(desc(transactions.amountKobo))
    .limit(5);

  // Budget status for the month this period ends in.
  const last = new Date(p.end.getTime() - 1);
  const mStart = new Date(last.getFullYear(), last.getMonth(), 1);
  const mEnd = new Date(last.getFullYear(), last.getMonth() + 1, 1);
  const monthSpend = await db
    .select({ categoryId: transactions.categoryId, spent: sql<number>`sum(${transactions.amountKobo})::int` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.kind, "expense"), gte(transactions.occurredAt, mStart), lt(transactions.occurredAt, mEnd)))
    .groupBy(transactions.categoryId);
  const spentBy = new Map(monthSpend.map((r) => [r.categoryId, r.spent]));
  const cats = await getCategories(userId);
  const limits = await db.select().from(budgets).where(eq(budgets.userId, userId));
  const status = cats
    .map((c) => ({ name: c.name, spent: spentBy.get(c.id) ?? 0, limit: limits.find((b) => b.categoryId === c.id)?.limitKobo ?? 0 }))
    .filter((r) => r.limit > 0 && r.spent / r.limit >= 0.8)
    .map((r) => ({ name: r.name, over: r.spent > r.limit }));

  return { totals, prevSpent: prev.spent, topCategories, perBank, largest, status };
}

export async function getPeriodTransactions(userId: string, p: Period) {
  return db
    .select({
      occurredAt: transactions.occurredAt,
      kind: transactions.kind,
      amountKobo: transactions.amountKobo,
      merchant: transactions.merchant,
      note: transactions.note,
      bank: banks.name,
      category: categories.name,
    })
    .from(transactions)
    .leftJoin(banks, eq(transactions.bankId, banks.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.userId, userId), gte(transactions.occurredAt, p.start), lt(transactions.occurredAt, p.end)))
    .orderBy(transactions.occurredAt);
}
