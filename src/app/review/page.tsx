import { Suspense } from "react";
import { BackLink, Screen, bankBadge, fallbackBadge } from "@/components/Shell";
import { resolveReview } from "@/lib/actions";
import { ensureDefaults, getCategories, getReviewItems, requireUserId } from "@/lib/data";
import { naira } from "@/lib/format";

export const metadata = { title: "Needs review" };

const btn = (primary: boolean) => ({ minHeight: 44, padding: "0 14px", borderRadius: 22, fontSize: 14, fontWeight: 600, cursor: "pointer", border: `1px solid ${primary ? "#0E6B4E" : "#CFCABD"}`, background: primary ? "#0E6B4E" : "#FFFFFF", color: primary ? "#FFFFFF" : "#1A211D" }) as const;

export default function ReviewPage() {
  return (
    <Suspense fallback={<Screen><p>Loading…</p></Screen>}>
      <Review />
    </Suspense>
  );
}

async function Review() {
  const userId = await requireUserId();
  await ensureDefaults(userId);
  const [items, cats] = await Promise.all([getReviewItems(userId), getCategories(userId)]);
  // Suggest the first few categories (design shows Other / Bills / + New).
  const suggest = ["Other", "Bills", "Food"].filter((n) => cats.some((c) => c.name === n));

  return (
    <Screen>
      <BackLink title="Needs review" sub={items.length ? `${items.length} to confirm.` : "Nothing to confirm."} />
      {items.map((t) => {
        const badge = bankBadge[t.bank ?? ""] ?? fallbackBadge;
        const choices = [{ v: "__income", l: "Income" }, { v: "__transfer", l: "Transfer" }, ...suggest.map((n) => ({ v: n, l: n }))];
        return (
          <div key={t.id} style={{ background: "#FFFFFF", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              {t.bank ? <span style={{ fontSize: 12, fontWeight: 700, color: badge.color, background: badge.bg, borderRadius: 6, padding: "2px 6px" }}>{t.bank}</span> : <span />}
              <span style={{ fontSize: 12, color: "#5B665F" }}>{t.occurredAt.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
            </div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{naira(t.kind === "income" ? t.amountKobo : -t.amountKobo, { sign: true })}</div>
            <div style={{ fontSize: 14, color: "#3F4A43", overflowWrap: "anywhere" }}>{t.merchant}</div>
            <form action={resolveReview} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <input type="hidden" name="id" value={t.id} />
              {choices.map((c, i) => (
                <button key={c.v} type="submit" name="choice" value={c.v} style={btn(i === 0)}>{c.l}</button>
              ))}
            </form>
          </div>
        );
      })}
    </Screen>
  );
}
