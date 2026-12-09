import Link from "next/link";
import { Suspense } from "react";
import { Screen } from "@/components/Shell";
import { ensureDefaults, getBanks, getTransactions, requireUserId } from "@/lib/data";
import { dayLabel, naira } from "@/lib/format";

export const metadata = { title: "Activity" };

const chip = (on: boolean) => ({ minHeight: 44, padding: "0 16px", borderRadius: 22, display: "inline-flex", alignItems: "center", whiteSpace: "nowrap", fontSize: 14, fontWeight: 600, border: `1px solid ${on ? "#0E6B4E" : "#CFCABD"}`, background: on ? "#0E6B4E" : "#FFFFFF", color: on ? "#FFFFFF" : "#1A211D" }) as const;

export default function ActivityPage(props: PageProps<"/activity">) {
  return (
    <Suspense fallback={<Screen active="/activity"><p>Loading…</p></Screen>}>
      <Activity searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Activity({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const bankId = typeof sp.bank === "string" ? sp.bank : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const userId = await requireUserId();
  await ensureDefaults(userId);
  const [banks, rows] = await Promise.all([getBanks(userId), getTransactions(userId, { bankId, q: q || undefined })]);

  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = dayLabel(r.occurredAt);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  return (
    <Screen active="/activity">
      <h1 style={{ margin: 0, fontSize: 26, lineHeight: "32px", fontWeight: 700, letterSpacing: "-0.02em" }}>Activity</h1>

      <form action="/activity" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {bankId && <input type="hidden" name="bank" value={bankId} />}
        <label htmlFor="search" style={{ fontSize: 13, fontWeight: 600, color: "#3F4A43" }}>Search transactions</label>
        <input id="search" name="q" type="search" defaultValue={q} placeholder="Search note, merchant or category" style={{ height: 48, boxSizing: "border-box", border: "1px solid #CFCABD", borderRadius: 14, padding: "0 14px", fontSize: 15, background: "#FFFFFF", color: "#1A211D" }} />
      </form>

      <div style={{ display: "flex", gap: 8, overflowX: "auto" }}>
        <Link href={q ? `/activity?q=${encodeURIComponent(q)}` : "/activity"} aria-current={!bankId} style={chip(!bankId)}>All banks</Link>
        {banks.map((b) => (
          <Link key={b.id} href={`/activity?bank=${b.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={bankId === b.id} style={chip(bankId === b.id)}>{b.name}</Link>
        ))}
      </div>

      {rows.length === 0 && (
        <p style={{ margin: 0, fontSize: 14, color: "#5B665F" }}>
          {q || bankId ? "Nothing matches." : "No transactions yet."} <Link href="/add" style={{ color: "#0E6B4E", fontWeight: 600 }}>Add an expense</Link>
        </p>
      )}

      {[...groups].map(([day, items]) => {
        const spent = items.filter((i) => i.kind === "expense").reduce((s, i) => s + i.amountKobo, 0);
        return (
          <div key={day}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 15, lineHeight: "22px", fontWeight: 700 }}>{day}</h2>
              {spent > 0 && <span style={{ fontSize: 13, color: "#5B665F" }}>Spent {naira(spent)}</span>}
            </div>
            <div style={{ background: "#FFFFFF", borderRadius: 16, overflow: "hidden" }}>
              {items.map((t, i) => {
                const meta = [t.needsReview ? "Needs review" : t.kind === "transfer" ? "Transfer" : t.kind === "income" ? "Income" : t.category, t.bank, t.kind === "transfer" ? "not counted as spending" : null].filter(Boolean).join(" · ");
                const sign = t.kind === "income" ? "+" : "−";
                const inner = (
                  <>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 15, lineHeight: "20px", fontWeight: 600, overflowWrap: "anywhere" }}>{t.merchant ?? t.note ?? "Transaction"}</div>
                      <div style={{ fontSize: 12, lineHeight: "16px", color: t.needsReview ? "#6B4100" : "#5B665F" }}>{meta}</div>
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: t.kind === "income" ? "#0E6B4E" : "#1A211D", whiteSpace: "nowrap" }}>{sign}{naira(t.amountKobo)}</div>
                  </>
                );
                const style = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "12px 16px", minHeight: 56, boxSizing: "border-box", borderTop: i ? "1px solid #F0ECE2" : "0", background: t.needsReview ? "#FFF8E8" : "#FFFFFF" } as const;
                return t.needsReview ? <Link key={t.id} href="/review" style={style}>{inner}</Link> : <div key={t.id} style={style}>{inner}</div>;
              })}
            </div>
          </div>
        );
      })}
    </Screen>
  );
}
