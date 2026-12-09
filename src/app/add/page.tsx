import Link from "next/link";
import { Suspense } from "react";
import { Home } from "@/components/HomeView";
import { QuickAdd } from "@/components/QuickAdd";
import { addTransaction } from "@/lib/actions";
import { ensureDefaults, getBanks, getCategories, requireUserId } from "@/lib/data";

export const metadata = { title: "Add expense" };

export default function AddPage(props: PageProps<"/add">) {
  return (
    <div style={{ position: "relative", width: "100%", maxWidth: 480, height: "100dvh", overflow: "hidden", background: "#F5F3EE", fontFamily: "Inter,system-ui,sans-serif", color: "#1A211D" }}>
      {/* The home screen stays visible behind the sheet, as in the design. */}
      <div aria-hidden="true" inert style={{ height: "100%", overflow: "hidden" }}>
        <Suspense fallback={null}>
          <Home />
        </Suspense>
      </div>

      <Link href="/" tabIndex={-1} aria-hidden="true" className="sheet-backdrop" style={{ position: "absolute", inset: 0, background: "rgba(26,33,29,0.5)" }} />

      <Suspense fallback={null}>
        <Sheet searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Sheet({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error } = await searchParams;
  const userId = await requireUserId();
  await ensureDefaults(userId);
  const [cats, banks] = await Promise.all([getCategories(userId), getBanks(userId)]);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="add-title" className="sheet" style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "92dvh", overflowY: "auto", background: "#FFFFFF", borderRadius: "24px 24px 0 0", boxShadow: "0 -8px 32px rgba(0,0,0,0.12)" }}>
      <div style={{ padding: "12px 20px 0" }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: "#D5D0C4", margin: "0 auto" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 52 }}>
          <h1 id="add-title" style={{ margin: 0, fontSize: 22, lineHeight: "28px", fontWeight: 700, letterSpacing: "-0.01em" }}>Add expense</h1>
          <Link href="/" aria-label="Close" style={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", marginRight: -10 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3F4A43" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </Link>
        </div>
      </div>
      <QuickAdd action={addTransaction} categories={cats.map((c) => ({ id: c.id, name: c.name }))} banks={banks.map((b) => ({ id: b.id, name: b.name }))} error={error === "amount"} today={today} />
    </div>
  );
}
