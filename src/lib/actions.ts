"use server";

import { and, eq, ilike } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { signOut } from "@/auth";
import { alertKeys, banks, budgets, categories, gmailConnections, rules, transactions } from "@/db/schema";
import { hashKey, newKey, parseAlert } from "@/lib/alerts";
import { syncUser } from "@/lib/gmail";
import { naira, parseQuick } from "@/lib/format";
import { ensureDefaults, requireUserId } from "@/lib/data";

function str(v: FormDataEntryValue | null) {
  return typeof v === "string" ? v.trim() : "";
}

export async function addTransaction(formData: FormData) {
  const userId = await requireUserId();
  await ensureDefaults(userId);
  const quick = str(formData.get("quick"));
  const { amountKobo, rest } = parseQuick(quick);
  if (!amountKobo || amountKobo <= 0) redirect("/add?error=amount");

  // Category: explicit pick wins, otherwise match a category name in the typed text.
  let categoryId = str(formData.get("categoryId")) || null;
  if (!categoryId && rest) {
    const cats = await db.select().from(categories).where(eq(categories.userId, userId));
    const lower = rest.toLowerCase();
    categoryId = cats.find((c) => lower.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(lower))?.id ?? null;
  }
  if (!categoryId) {
    const userRules = await db.select().from(rules).where(eq(rules.userId, userId));
    categoryId = userRules.find((r) => quick.toLowerCase().includes(r.keyword.toLowerCase()))?.categoryId ?? null;
  }
  const bankId = str(formData.get("bankId")) || null;

  // Optional date (yyyy-mm-dd). Today keeps the current time; other days use midday.
  const dateStr = str(formData.get("date"));
  let occurredAt = new Date();
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const d = new Date(`${dateStr}T12:00:00`);
    if (!Number.isNaN(d.getTime()) && d <= new Date() && d.toDateString() !== occurredAt.toDateString()) occurredAt = d;
  }

  await db.insert(transactions).values({
    userId,
    kind: "expense",
    occurredAt,
    amountKobo,
    merchant: quick,
    note: str(formData.get("note")) || null,
    bankId,
    categoryId,
    needsReview: !categoryId,
  });
  revalidatePath("/", "layout");
  redirect("/");
}

/** Review screen: confirm a category, or mark as income / transfer. */
export async function resolveReview(formData: FormData) {
  const userId = await requireUserId();
  const id = str(formData.get("id"));
  const choice = str(formData.get("choice"));
  const where = and(eq(transactions.id, id), eq(transactions.userId, userId));
  if (choice === "__income") {
    await db.update(transactions).set({ kind: "income", needsReview: false }).where(where);
  } else if (choice === "__transfer") {
    await db.update(transactions).set({ kind: "transfer", needsReview: false }).where(where);
  } else {
    const [cat] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.userId, userId), ilike(categories.name, choice)));
    if (cat) await db.update(transactions).set({ categoryId: cat.id, needsReview: false }).where(where);
  }
  revalidatePath("/", "layout");
}

export async function setBudgetLimit(formData: FormData) {
  const userId = await requireUserId();
  const categoryId = str(formData.get("categoryId")) || null;
  const naira = Number(str(formData.get("limit")).replace(/,/g, ""));
  if (!Number.isFinite(naira) || naira < 0) return;
  const limitKobo = Math.round(naira * 100);
  const rows = await db.select().from(budgets).where(eq(budgets.userId, userId));
  const existing = rows.find((r) => (r.categoryId ?? null) === categoryId);
  if (existing) await db.update(budgets).set({ limitKobo }).where(eq(budgets.id, existing.id));
  else await db.insert(budgets).values({ userId, categoryId, limitKobo });
  revalidatePath("/", "layout");
}

export async function deleteTransaction(formData: FormData) {
  const userId = await requireUserId();
  await db.delete(transactions).where(and(eq(transactions.id, str(formData.get("id"))), eq(transactions.userId, userId)));
  revalidatePath("/", "layout");
}

export async function ensureBank(name: string) {
  const userId = await requireUserId();
  await db.insert(banks).values({ userId, name }).onConflictDoNothing();
}

// ---- Settings ----


export type KeyState = { key?: string; last4?: string } | null;

/** Creates (or replaces) the alert key. The full key is returned once and never stored. */
export async function generateAlertKey(): Promise<KeyState> {
  const userId = await requireUserId();
  const key = newKey();
  const row = { userId, keyHash: hashKey(key), last4: key.slice(-4), createdAt: new Date() };
  await db.insert(alertKeys).values(row).onConflictDoUpdate({ target: alertKeys.userId, set: { keyHash: row.keyHash, last4: row.last4, createdAt: row.createdAt } });
  revalidatePath("/settings");
  return { key, last4: row.last4 };
}

/** Dry run of the SMS parser: shows what an alert would become without saving anything. */
export async function testAlert(_prev: string | null, formData: FormData): Promise<string> {
  await requireUserId();
  const text = str(formData.get("sample")) || "FirstBank: Debit NGN 1,500.00 on 09-Dec. Bal NGN 85,610.00";
  const p = parseAlert(text);
  if (!p) return "No amount found in that message.";
  return `Would be saved as ${p.kind === "income" ? "income" : "an expense"} of ${naira(p.amountKobo)}${p.bank ? ` from ${p.bank}` : ""}, and sent to Needs review unless a rule matches.`;
}

export async function addRule(formData: FormData) {
  const userId = await requireUserId();
  const keyword = str(formData.get("keyword")).slice(0, 80);
  const categoryId = str(formData.get("categoryId"));
  if (!keyword || !categoryId) return;
  const [cat] = await db.select().from(categories).where(and(eq(categories.id, categoryId), eq(categories.userId, userId)));
  if (!cat) return;
  await db.insert(rules).values({ userId, keyword, categoryId }).onConflictDoUpdate({ target: [rules.userId, rules.keyword], set: { categoryId } });
  revalidatePath("/settings");
}

export async function deleteRule(formData: FormData) {
  const userId = await requireUserId();
  await db.delete(rules).where(and(eq(rules.id, str(formData.get("id"))), eq(rules.userId, userId)));
  revalidatePath("/settings");
}

export async function addCategory(formData: FormData) {
  const userId = await requireUserId();
  const name = str(formData.get("name")).slice(0, 40);
  if (!name) return;
  await db.insert(categories).values({ userId, name }).onConflictDoNothing();
  revalidatePath("/", "layout");
}

export async function signOutAction() {
  await signOut({ redirectTo: "/signin" });
}

export async function deleteAccount(formData: FormData) {
  const userId = await requireUserId();
  if (str(formData.get("confirm")) !== "DELETE") redirect("/settings?error=confirm");
  for (const t of [transactions, budgets, rules, alertKeys, gmailConnections, categories, banks]) {
    await db.delete(t).where(eq(t.userId, userId));
  }
  await signOut({ redirectTo: "/signin" });
}

// ---- Gmail ----

export async function syncNow() {
  const userId = await requireUserId();
  await syncUser(userId, { force: true });
  revalidatePath("/", "layout");
}

export async function saveSenders(formData: FormData) {
  const userId = await requireUserId();
  const senders = str(formData.get("senders"))
    .split(/[,\n]/)
    .map((x) => x.trim().toLowerCase())
    .filter((x) => /^[a-z0-9@._-]{2,60}$/.test(x))
    .slice(0, 12)
    .join(",");
  if (!senders) return;
  await db.update(gmailConnections).set({ senders }).where(eq(gmailConnections.userId, userId));
  revalidatePath("/settings");
}

export async function disconnectGmail() {
  const userId = await requireUserId();
  await db.delete(gmailConnections).where(eq(gmailConnections.userId, userId));
  revalidatePath("/settings");
}
