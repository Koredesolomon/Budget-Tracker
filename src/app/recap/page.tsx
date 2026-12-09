import Link from "next/link";
import { Suspense } from "react";
import { Screen, StatusChip } from "@/components/Shell";
import { currentPeriods, ensureDefaults, getRecap, parsePeriodKey, previousPeriod, requireUserId } from "@/lib/data";
import { naira, pct } from "@/lib/format";

export const metadata = { title: "Recap" };

const bankColor: Record<string, string> = { FirstBank: "#1F4A7A", OPay: "#3FA37F", Xara: "#9B6BC4" };
const card = { background: "#FFFFFF", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 12 } as const;
const h2 = { margin: 0, fontSize: 15, lineHeight: "22px", fontWeight: 700 } as const;

export default function RecapPage(props: PageProps<"/recap">) {
  return (
    <Suspense fallback={<Screen active="/recap"><p>Loading…</p></Screen>}>
      <Recap searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Recap({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const userId = await requireUserId();
  await ensureDefaults(userId);
  const { completed, inProgress } = currentPeriods();
  const period = parsePeriodKey(typeof sp.p === "string" ? sp.p : undefined) ?? completed;
  const prev = previousPeriod(period);
  const r = await getRecap(userId, period);
  const { totals } = r;

  const change = r.prevSpent > 0 ? ((totals.spent - r.prevSpent) / r.prevSpent) * 100 : null;
  const topMax = Math.max(1, ...r.topCategories.map((c) => c.spent));
  const bankTotal = r.perBank.reduce((s, b) => s + b.spent, 0);
  const readyOn = inProgress.endsOn.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const tab = (on: boolean) => ({ minHeight: 48, borderRadius: 12, border: 0, background: on ? "#FFFFFF" : "transparent", color: on ? "#1A211D" : "#5B665F", fontSize: 14, fontWeight: 700, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }) as const;

  return (
    <Screen active="/recap">
      <div>
        <h1 style={{ margin: 0, fontSize: 26, lineHeight: "32px", fontWeight: 700, letterSpacing: "-0.02em" }}>Recap</h1>
        <p style={{ margin: "4px 0 0", fontSize: 14, lineHeight: "20px", color: "#5B665F" }}>Built on the 1st and the 15th. No manual work.</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 4, background: "#E9E5DA", borderRadius: 16, padding: 4 }}>
        <Link href={`/recap?p=${completed.key}`} aria-current={period.key === completed.key} style={tab(period.key === completed.key)}>{completed.label}</Link>
        <span aria-disabled="true" style={{ ...tab(false), opacity: 0.8 }}>
          {inProgress.label}
          <span style={{ fontSize: 11, fontWeight: 500 }}>ready {readyOn}</span>
        </span>
      </div>

      <div style={{ background: "#0E6B4E", color: "#FFFFFF", borderRadius: 20, padding: 20 }}>
        <div style={{ fontSize: 13, color: "#D5EBE2" }}>Spent, {period.label}</div>
        <div style={{ fontSize: 34, lineHeight: "40px", fontWeight: 700, letterSpacing: "-0.02em" }}>{naira(totals.spent)}</div>
        <div style={{ fontSize: 13, color: "#D5EBE2", marginTop: 4 }}>
          {change === null ? `No spending in ${prev.label} to compare` : `${change >= 0 ? "Up" : "Down"} ${Math.abs(change).toFixed(1)}% on ${prev.label} (${naira(r.prevSpent)})`}
        </div>
        <div style={{ display: "flex", gap: 24, marginTop: 16, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.25)" }}>
          <div><div style={{ fontSize: 12, color: "#D5EBE2" }}>Income</div><div style={{ fontSize: 16, fontWeight: 700 }}>{naira(totals.income)}</div></div>
          <div><div style={{ fontSize: 12, color: "#D5EBE2" }}>Net</div><div style={{ fontSize: 16, fontWeight: 700 }}>{naira(totals.income - totals.spent, { sign: true })}</div></div>
        </div>
      </div>

      <div style={card}>
        <h2 style={h2}>Top categories</h2>
        {r.topCategories.length === 0 && <p style={{ margin: 0, fontSize: 14, color: "#5B665F" }}>No spending in this period.</p>}
        {r.topCategories.map((c) => (
          <div key={c.name}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, lineHeight: "20px" }}><span style={{ fontWeight: 600 }}>{c.name}</span><span>{naira(c.spent)}</span></div>
            <div style={{ height: 8, borderRadius: 4, background: "#ECE8DD", marginTop: 6 }}><div style={{ width: `${pct(c.spent, topMax)}%`, height: 8, borderRadius: 4, background: "#0E6B4E" }} /></div>
          </div>
        ))}
      </div>

      <div style={card}>
        <h2 style={h2}>Spend per bank</h2>
        {bankTotal === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: "#5B665F" }}>No spending in this period.</p>
        ) : (
          <>
            <div role="img" aria-label="Share of spending by bank" style={{ display: "flex", height: 12, borderRadius: 6, overflow: "hidden", gap: 2 }}>
              {r.perBank.map((b) => <div key={b.name} style={{ width: `${pct(b.spent, bankTotal)}%`, background: bankColor[b.name] ?? "#8A948D" }} />)}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {r.perBank.map((b) => (
                <div key={b.name} style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}><span style={{ width: 10, height: 10, borderRadius: 2, background: bankColor[b.name] ?? "#8A948D" }} />{b.name}</span>
                  <span>{pct(b.spent, bankTotal)}% · {naira(b.spent)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div style={{ ...card, gap: 0 }}>
        <h2 style={{ ...h2, marginBottom: 8 }}>Largest expenses</h2>
        {r.largest.map((t, i) => {
          return (
            <div key={t.id} style={{ minHeight: 48, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, borderTop: i ? "1px solid #EEEAE0" : 0, padding: "6px 0" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{t.merchant ?? "Expense"}</div>
                <div style={{ fontSize: 12, color: "#5B665F" }}>{[t.category ?? "Uncategorised", t.bank].filter(Boolean).join(" · ")}</div>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: "nowrap" }}>{naira(t.amountKobo)}</div>
            </div>
          );
        })}
      </div>

      <div style={card}>
        <h2 style={h2}>Budget status</h2>
        {r.status.length === 0 && <div style={{ fontSize: 14, color: "#5B665F" }}>All budgets are under 80%.</div>}
        {r.status.map((s) => (
          <div key={s.name} style={{ fontSize: 14, fontWeight: 600, display: "flex", alignItems: "center" }}>
            <StatusChip t={s.over ? "over" : "warn"} /><span style={{ marginLeft: 8 }}>{s.name}</span>
          </div>
        ))}
        <div style={{ fontSize: 13, color: "#5B665F" }}>
          {totals.review} {totals.review === 1 ? "item still needs" : "items still need"} review · {totals.transfers} {totals.transfers === 1 ? "transfer" : "transfers"} left out of spending
        </div>
      </div>

      <a href={`/api/recap/export?p=${period.key}`} download style={{ height: 52, borderRadius: 16, background: "#0E6B4E", color: "#FFFFFF", fontSize: 16, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
        Export as CSV
      </a>
    </Screen>
  );
}
