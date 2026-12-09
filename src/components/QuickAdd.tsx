"use client";

import { useState } from "react";
import { parseQuick, naira } from "@/lib/format";

type Opt = { id: string; name: string };

const pill = { minHeight: 44, padding: "0 16px", borderRadius: 22, border: "1px solid #CFCABD", background: "#FFFFFF", color: "#1A211D", fontSize: 14, fontWeight: 600, display: "inline-flex", alignItems: "center", cursor: "pointer" } as const;
const label = { fontSize: 13, lineHeight: "18px", fontWeight: 600, color: "#3F4A43" } as const;
const box = { height: 48, boxSizing: "border-box", border: "1px solid #CFCABD", borderRadius: 12, padding: "0 14px", fontSize: 15, color: "#1A211D", background: "#FFFFFF", minWidth: 0, width: "100%" } as const;

export function QuickAdd({ action, categories, banks, error, today }: { action: (fd: FormData) => void | Promise<void>; categories: Opt[]; banks: Opt[]; error?: boolean; today: string }) {
  const [quick, setQuick] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [bank, setBank] = useState<string | null>(null);
  const [date, setDate] = useState(today);

  const { amountKobo, rest } = parseQuick(quick);
  const lower = rest.toLowerCase();
  const matched = lower ? categories.find((c) => lower.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(lower)) : undefined;
  const categoryId = picked ?? matched?.id ?? null;
  const catName = categories.find((c) => c.id === categoryId)?.name;
  const isToday = date === today;
  const dayLabel = isToday ? "Today" : new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  return (
    <form action={action} style={{ padding: "0 20px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <label htmlFor="quick" style={label}>Type it the way you would say it</label>
        <input id="quick" name="quick" type="text" required autoFocus autoComplete="off" value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="5k transport" aria-describedby={error ? "err" : "preview"} style={{ height: 52, boxSizing: "border-box", border: "2px solid #0E6B4E", borderRadius: 14, padding: "0 16px", fontSize: 18, fontWeight: 500, color: "#1A211D", background: "#FFFFFF" }} />
        {error && <div id="err" role="alert" style={{ fontSize: 13, color: "#8C1B14" }}>Include an amount, like 5k or 2,500.</div>}
      </div>

      <div id="preview" aria-live="polite" style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, boxSizing: "border-box", padding: "0 14px", borderRadius: 12, background: amountKobo ? "#DCEEE6" : "#F0ECE2", color: amountKobo ? "#0A4F3A" : "#5B665F", fontSize: 14, lineHeight: "20px", fontWeight: 600 }}>
        {amountKobo ? (
          <>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0A4F3A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
            <span>{naira(amountKobo)} · {catName ?? "Needs review"} · {dayLabel}</span>
          </>
        ) : (
          <span>Start with an amount, like 5k or 2,500</span>
        )}
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ ...label, padding: 0, marginBottom: 8 }}>Category</legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {categories.map((c) => {
            const on = c.id === categoryId;
            return (
              <button key={c.id} type="button" aria-pressed={on} onClick={() => setPicked(on && picked ? null : c.id)} style={{ ...pill, ...(on ? { background: "#0E6B4E", borderColor: "#0E6B4E", color: "#FFFFFF" } : {}) }}>{c.name}</button>
            );
          })}
        </div>
        <input type="hidden" name="categoryId" value={picked ?? ""} />
      </fieldset>

      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ ...label, padding: 0, marginBottom: 8 }}>Paid from <span style={{ fontWeight: 500, color: "#5B665F" }}>(optional)</span></legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {banks.map((b) => {
            const on = b.id === bank;
            return (
              <button key={b.id} type="button" aria-pressed={on} onClick={() => setBank(on ? null : b.id)} style={{ ...pill, ...(on ? { background: "#0E6B4E", borderColor: "#0E6B4E", color: "#FFFFFF" } : {}) }}>{b.name}</button>
            );
          })}
        </div>
        <input type="hidden" name="bankId" value={bank ?? ""} />
      </fieldset>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="date" style={label}>Date</label>
          <input id="date" name="date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value || today)} style={box} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="note" style={label}>Note</label>
          <input id="note" name="note" type="text" placeholder="What was it for?" style={box} />
        </div>
      </div>

      <button type="submit" style={{ height: 52, border: 0, borderRadius: 16, background: "#0E6B4E", color: "#FFFFFF", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>Save</button>
    </form>
  );
}
