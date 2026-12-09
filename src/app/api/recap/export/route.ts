import { auth } from "@/auth";
import { currentPeriods, getPeriodTransactions, parsePeriodKey } from "@/lib/data";

const cell = (v: string | number | null) => {
  const s = String(v ?? "");
  // Quote fields, and neutralise spreadsheet formulas.
  const safe = /^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return new Response("Unauthorized", { status: 401 });
  const key = new URL(req.url).searchParams.get("p") ?? undefined;
  const all = key === "all";
  const period = parsePeriodKey(key) ?? currentPeriods().completed;
  const rows = await getPeriodTransactions(userId, all ? { ...period, start: new Date(0), end: new Date("9999-12-31") } : period);
  const lines = [
    ["Date", "Type", "Amount (NGN)", "Description", "Category", "Bank", "Note"].map(cell).join(","),
    ...rows.map((r) =>
      [r.occurredAt.toISOString().slice(0, 10), r.kind, (r.amountKobo / 100).toFixed(2), r.merchant, r.category, r.bank, r.note].map(cell).join(","),
    ),
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${all ? "all-transactions" : `recap-${period.key}`}.csv"`,
    },
  });
}
