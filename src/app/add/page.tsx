import Link from "next/link";
import { Suspense } from "react";
import { addTransaction } from "@/lib/actions";
import { ensureDefaults, getBanks, getCategories, requireUserId } from "@/lib/data";

export const metadata = { title: "Add expense" };

const pill = { minHeight: 44, padding: "0 16px", borderRadius: 22, border: "1px solid #CFCABD", background: "#FFFFFF", color: "#1A211D", fontSize: 14, fontWeight: 600, display: "inline-flex", alignItems: "center", cursor: "pointer" } as const;
const label = { fontSize: 13, lineHeight: "18px", fontWeight: 600, color: "#3F4A43" } as const;

export default function AddPage(props: PageProps<"/add">) {
  return (
    <Suspense fallback={null}>
      <Add searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Add({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error } = await searchParams;
  const userId = await requireUserId();
  await ensureDefaults(userId);
  const [cats, banks] = await Promise.all([getCategories(userId), getBanks(userId)]);

  return (
    <div style={{ width: "100%", maxWidth: 480, minHeight: "100dvh", background: "#FFFFFF", color: "#1A211D", fontFamily: "Inter,system-ui,sans-serif" }}>
      <form action={addTransaction} style={{ padding: "12px 20px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 44 }}>
          <h1 style={{ margin: 0, fontSize: 22, lineHeight: "28px", fontWeight: 700, letterSpacing: "-0.01em" }}>Add expense</h1>
          <Link href="/" aria-label="Close" style={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", marginRight: -10 }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3F4A43" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </Link>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="quick" style={label}>Type it the way you would say it</label>
          <input id="quick" name="quick" type="text" required autoFocus placeholder="5k transport" aria-describedby={error ? "err" : undefined} style={{ height: 52, boxSizing: "border-box", border: "2px solid #0E6B4E", borderRadius: 14, padding: "0 16px", fontSize: 18, fontWeight: 500, color: "#1A211D", background: "#FFFFFF" }} />
          {error === "amount" && <div id="err" role="alert" style={{ fontSize: 13, color: "#8C1B14" }}>Include an amount, like 5k or 2,500.</div>}
        </div>

        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          <legend style={{ ...label, padding: 0, marginBottom: 8 }}>Category <span style={{ fontWeight: 500, color: "#5B665F" }}>(optional, we match the words you typed)</span></legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {cats.map((c) => (
              <label key={c.id} style={pill} className="pick">
                <input type="radio" name="categoryId" value={c.id} style={{ position: "absolute", opacity: 0 }} />
                {c.name}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          <legend style={{ ...label, padding: 0, marginBottom: 8 }}>Paid from <span style={{ fontWeight: 500, color: "#5B665F" }}>(optional)</span></legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {banks.map((b) => (
              <label key={b.id} style={pill} className="pick">
                <input type="radio" name="bankId" value={b.id} style={{ position: "absolute", opacity: 0 }} />
                {b.name}
              </label>
            ))}
          </div>
        </fieldset>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="note" style={label}>Note</label>
          <input id="note" name="note" type="text" placeholder="What was it for?" style={{ height: 48, boxSizing: "border-box", border: "1px solid #CFCABD", borderRadius: 12, padding: "0 14px", fontSize: 15, color: "#1A211D", background: "#FFFFFF" }} />
        </div>

        <button type="submit" style={{ height: 52, border: 0, borderRadius: 16, background: "#0E6B4E", color: "#FFFFFF", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>Save</button>
      </form>
    </div>
  );
}
