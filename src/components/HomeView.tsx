import Link from "next/link";
import { after } from "next/server";
import { Bar, Screen, StatusChip, bankBadge, fallbackBadge, tone } from "@/components/Shell";
import { ensureDefaults, getBanks, getCategories, getMonthSummary, monthRange, requireUserId } from "@/lib/data";
import { naira, pct } from "@/lib/format";
import { syncUser } from "@/lib/gmail";

export async function Home() {
  const userId = await requireUserId();
  await ensureDefaults(userId);
  // Pick up new bank emails after the page is sent (no-op unless Gmail is connected and a minute has passed).
  after(() => syncUser(userId).then(() => undefined, () => undefined));
  const [sum, cats, banks] = await Promise.all([getMonthSummary(userId), getCategories(userId), getBanks(userId)]);
  const { day, daysInMonth } = monthRange();
  const month = new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  // Show the three categories closest to (or over) their limit.
  const budgetRows = cats
    .map((c) => ({ id: c.id, name: c.name, spent: sum.spentByCategory.get(c.id) ?? 0, limit: sum.limitByCategory.get(c.id) ?? 0 }))
    .filter((r) => r.limit > 0)
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit)
    .slice(0, 3);

  return (
    <Screen active="/">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <div style={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: "#5B665F" }}>{month}</div>
          <h1 style={{ margin: "2px 0 0", fontSize: 26, lineHeight: "32px", fontWeight: 700, letterSpacing: "-0.02em" }}>Home</h1>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ fontSize: 12, lineHeight: "16px", fontWeight: 600, color: "#3F4A43", background: "#E9E5DA", borderRadius: 999, padding: "6px 12px" }}>Day {day} of {daysInMonth}</div>
          <Link href="/settings" aria-label="Settings" style={{ width: 44, height: 44, borderRadius: 22, background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3F4A43" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
          </Link>
        </div>
      </div>

      <div style={{ background: "#0E6B4E", color: "#FFFFFF", borderRadius: 20, padding: 20, display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 13, lineHeight: "18px", fontWeight: 500, color: "#D5EBE2" }}>Spent this month</div>
        <div style={{ fontSize: 34, lineHeight: "40px", fontWeight: 700, letterSpacing: "-0.02em", marginTop: 4 }}>{naira(sum.spent)}</div>
        <div style={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,0.25)", marginTop: 12 }}>
          <div style={{ width: `${Math.min(100, pct(sum.spent, sum.cap))}%`, height: 8, borderRadius: 4, background: "#FFFFFF" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, lineHeight: "18px", marginTop: 8, color: "#D5EBE2" }}>
          <span>{pct(sum.spent, sum.cap)}% of {naira(sum.cap)} cap</span>
          <span style={{ fontWeight: 600, color: "#FFFFFF" }}>{naira(Math.max(0, sum.cap - sum.spent))} left</span>
        </div>
        <div style={{ display: "flex", gap: 24, marginTop: 16, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.25)" }}>
          <div><div style={{ fontSize: 12, lineHeight: "16px", color: "#D5EBE2" }}>Income</div><div style={{ fontSize: 16, lineHeight: "22px", fontWeight: 700 }}>{naira(sum.income)}</div></div>
          <div><div style={{ fontSize: 12, lineHeight: "16px", color: "#D5EBE2" }}>Net</div><div style={{ fontSize: 16, lineHeight: "22px", fontWeight: 700 }}>{naira(sum.income - sum.spent, { sign: true })}</div></div>
        </div>
      </div>

      {sum.reviewCount > 0 && (
        <Link href="/review" style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 56, boxSizing: "border-box", padding: "0 16px", borderRadius: 16, background: "#FBEFD6", color: "#5E3A00" }}>
          <span style={{ width: 28, height: 28, borderRadius: 14, background: "#9A5B00", color: "#FFFFFF", fontSize: 14, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{sum.reviewCount}</span>
          <span style={{ flex: 1, fontSize: 14, lineHeight: "20px", fontWeight: 600 }}>{sum.reviewCount} {sum.reviewCount === 1 ? "alert needs" : "alerts need"} a category</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5E3A00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        </Link>
      )}

      <div style={{ background: "#FFFFFF", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: 15, lineHeight: "22px", fontWeight: 700 }}>Budgets</h2>
          <Link href="/budgets" style={{ minHeight: 44, margin: "-11px 0", display: "flex", alignItems: "center", fontSize: 13, fontWeight: 600, color: "#0E6B4E" }}>All budgets</Link>
        </div>
        {budgetRows.map((r) => {
          const t = tone(r.spent, r.limit);
          return (
            <div key={r.id}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14, lineHeight: "20px" }}>
                <span style={{ fontWeight: 600 }}>{r.name}<StatusChip t={t} /></span>
                <span style={{ fontSize: 13, color: "#5B665F" }}>{naira(r.spent)} of {naira(r.limit)}</span>
              </div>
              <Bar value={pct(r.spent, r.limit)} tone={t} />
            </div>
          );
        })}
      </div>

      <div>
        <h2 style={{ margin: "0 0 10px", fontSize: 15, lineHeight: "22px", fontWeight: 700 }}>By bank</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
          {banks.map((b) => {
            const badge = bankBadge[b.name] ?? fallbackBadge;
            return (
              <Link key={b.id} href="/banks" style={{ background: "#FFFFFF", borderRadius: 16, padding: 12, minHeight: 88, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ alignSelf: "flex-start", fontSize: 12, lineHeight: "16px", fontWeight: 700, color: badge.color, background: badge.bg, borderRadius: 6, padding: "2px 6px" }}>{b.name}</span>
                <span style={{ fontSize: 15, lineHeight: "20px", fontWeight: 700 }}>{naira(sum.spentByBank.get(b.id) ?? 0)}</span>
                <span style={{ fontSize: 12, lineHeight: "16px", color: "#5B665F" }}>spent</span>
              </Link>
            );
          })}
        </div>
      </div>
    </Screen>
  );
}
