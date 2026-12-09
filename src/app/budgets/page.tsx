import { Suspense } from "react";
import { BackLink, Bar, Screen, StatusChip, tone } from "@/components/Shell";
import { setBudgetLimit } from "@/lib/actions";
import { ensureDefaults, getCategories, getMonthSummary, requireUserId } from "@/lib/data";
import { naira, pct } from "@/lib/format";

export const metadata = { title: "Budgets" };

const input = { width: 110, height: 44, boxSizing: "border-box", border: "1px solid #CFCABD", borderRadius: 12, padding: "0 10px", fontSize: 14, textAlign: "right", background: "#FFFFFF", color: "#1A211D" } as const;
const save = { minHeight: 44, padding: "0 14px", border: 0, borderRadius: 12, background: "#0E6B4E", color: "#FFFFFF", fontSize: 13, fontWeight: 700, cursor: "pointer" } as const;

export default function BudgetsPage() {
  return (
    <Suspense fallback={<Screen><p>Loading…</p></Screen>}>
      <Budgets />
    </Suspense>
  );
}

async function Budgets() {
  const userId = await requireUserId();
  await ensureDefaults(userId);
  const [sum, cats] = await Promise.all([getMonthSummary(userId), getCategories(userId)]);
  const month = new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  return (
    <Screen>
      <BackLink title="Budgets" sub={`${month} · bars change colour at 80% and 100%`} />

      <div style={{ background: "#0E6B4E", color: "#FFFFFF", borderRadius: 20, padding: 20 }}>
        <div style={{ fontSize: 13, color: "#D5EBE2" }}>Monthly cap</div>
        <div style={{ fontSize: 30, fontWeight: 700 }}>{naira(sum.cap)}</div>
        <div style={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,0.25)", marginTop: 12 }}><div style={{ width: `${Math.min(100, pct(sum.spent, sum.cap))}%`, height: 8, borderRadius: 4, background: "#FFFFFF" }} /></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: 8, color: "#D5EBE2" }}><span>{naira(sum.spent)} spent · {pct(sum.spent, sum.cap)}%</span><span style={{ color: "#FFFFFF", fontWeight: 600 }}>{naira(Math.max(0, sum.cap - sum.spent))} left</span></div>
        <form action={setBudgetLimit} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14 }}>
          <label htmlFor="cap" style={{ fontSize: 13 }}>Edit limit (₦)</label>
          <input id="cap" name="limit" inputMode="numeric" defaultValue={sum.cap / 100} style={input} />
          <button type="submit" style={{ ...save, background: "#FFFFFF", color: "#0E6B4E" }}>Save</button>
        </form>
      </div>

      <div style={{ background: "#FFFFFF", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>By category</h2>
        {cats.map((c) => {
          const spent = sum.spentByCategory.get(c.id) ?? 0;
          const limit = sum.limitByCategory.get(c.id) ?? 0;
          const t = tone(spent, limit);
          return (
            <div key={c.id}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, lineHeight: "20px" }}>
                <span style={{ fontWeight: 600 }}>{c.name}<StatusChip t={t} /></span>
                <span style={{ fontSize: 13, color: "#5B665F" }}>{naira(spent)} of {naira(limit)}</span>
              </div>
              <Bar value={pct(spent, limit)} tone={t} />
              <form action={setBudgetLimit} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "flex-end", marginTop: 8 }}>
                <input type="hidden" name="categoryId" value={c.id} />
                <label htmlFor={`l-${c.id}`} style={{ fontSize: 12, color: "#5B665F" }}>Limit (₦)</label>
                <input id={`l-${c.id}`} name="limit" inputMode="numeric" defaultValue={limit / 100} style={input} />
                <button type="submit" style={save}>Save</button>
              </form>
            </div>
          );
        })}
      </div>
    </Screen>
  );
}
