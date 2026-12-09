import Link from "next/link";
import { Suspense } from "react";
import { Screen, bankBadge, fallbackBadge } from "@/components/Shell";
import { ensureDefaults, getBanks, getMonthSummary, getTransactions, requireUserId } from "@/lib/data";
import { naira } from "@/lib/format";

export const metadata = { title: "Banks" };

export default function BanksPage() {
  return (
    <Suspense fallback={<Screen active="/banks"><p>Loading…</p></Screen>}>
      <Banks />
    </Suspense>
  );
}

async function Banks() {
  const userId = await requireUserId();
  await ensureDefaults(userId);
  const [banks, sum] = await Promise.all([getBanks(userId), getMonthSummary(userId)]);
  const recent = await Promise.all(banks.map((b) => getTransactions(userId, { bankId: b.id, limit: 3 })));

  return (
    <Screen active="/banks">
      <div>
        <h1 style={{ margin: 0, fontSize: 26, lineHeight: "32px", fontWeight: 700, letterSpacing: "-0.02em" }}>Banks</h1>
        <p style={{ margin: "4px 0 0", fontSize: 14, lineHeight: "20px", color: "#5B665F" }}>Spend this month and latest activity per bank.</p>
      </div>
      {banks.map((b, i) => {
        const badge = bankBadge[b.name] ?? fallbackBadge;
        return (
          <div key={b.id} style={{ background: "#FFFFFF", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ alignSelf: "flex-start", fontSize: 13, fontWeight: 700, color: badge.color, background: badge.bg, borderRadius: 6, padding: "2px 8px" }}>{b.name}</span>
            <div>
              <div style={{ fontSize: 12, color: "#5B665F" }}>Spent this month</div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>{naira(sum.spentByBank.get(b.id) ?? 0)}</div>
            </div>
            {recent[i].length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {recent[i].map((t) => (
                  <div key={t.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13 }}>
                    <span style={{ overflowWrap: "anywhere" }}>{t.merchant ?? t.note}</span>
                    <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{t.kind === "income" ? "+" : "−"}{naira(t.amountKobo)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <Link href="/add" style={{ minHeight: 44, display: "flex", alignItems: "center", fontSize: 14, fontWeight: 600, color: "#0E6B4E" }}>Add a {b.name} expense</Link>
            )}
          </div>
        );
      })}
    </Screen>
  );
}
