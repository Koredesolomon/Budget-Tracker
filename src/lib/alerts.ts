import { createHash, randomBytes } from "node:crypto";

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");
export const newKey = () => `ak_${randomBytes(24).toString("hex")}`;

export const KNOWN_BANKS = ["FirstBank", "OPay", "Xara"];

export type ParsedAlert = {
  kind: "expense" | "income";
  amountKobo: number;
  bank: string | null;
  text: string;
};

const DEBIT = /\b(debit(ed)?|dr|sent|payment|purchase|pos|withdraw(al|n)?|transfer to|spent|paid|airtime|bill)\b/i;
const CREDIT = /\b(credit(ed)?|cr|received|deposit(ed)?|transfer from|inflow|reversal|refund(ed)?)\b/i;

/** Pulls amount, direction and bank out of a Nigerian bank SMS. Returns null if no amount is found. */
export function parseAlert(raw: string, sender?: string | null): ParsedAlert | null {
  const text = raw.replace(/\s+/g, " ").trim().slice(0, 500);
  // First money-looking amount that is not the balance figure.
  const withoutBalance = text.replace(/\b(avail(able)?\.?\s*)?bal(ance)?\b[^0-9₦]*(NGN|N|₦)?\s?[\d,]+(\.\d+)?/gi, " ");
  const m =
    withoutBalance.match(/\b(?:amt|amount|value)\s*[:\-]?\s*(?:NGN|₦|\bN)?\s*([\d,]+(?:\.\d{1,2})?)/i) ??
    withoutBalance.match(/(?:NGN|₦|\bN)\s?([\d,]+(?:\.\d{1,2})?)/i) ??
    withoutBalance.match(/([\d,]{3,}(?:\.\d{1,2})?)/);
  if (!m) return null;
  const amount = parseFloat(m[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const isDebit = DEBIT.test(withoutBalance);
  const isCredit = CREDIT.test(withoutBalance);
  // Ambiguous or neither: treat as an expense the user will confirm on Review.
  const kind = isCredit && !isDebit ? "income" : "expense";

  const hay = `${sender ?? ""} ${text}`.toLowerCase();
  const bank = KNOWN_BANKS.find((b) => hay.includes(b.toLowerCase())) ?? (hay.includes("first bank") ? "FirstBank" : null);
  return { kind, amountKobo: Math.round(amount * 100), bank, text };
}
