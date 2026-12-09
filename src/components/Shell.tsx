import Link from "next/link";
import type { ReactNode } from "react";

const icon = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

const tabs = [
  { href: "/", label: "Home", d: "M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" },
  { href: "/activity", label: "Activity", d: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" },
  { href: "/recap", label: "Recap", d: "M5 21V11M12 21V4M19 21v-8" },
  { href: "/banks", label: "Banks", d: "M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18" },
] as const;

export function BottomNav({ active }: { active?: string }) {
  const tab = (t: (typeof tabs)[number]) => (
    <Link
      key={t.href}
      href={t.href}
      style={{ flex: 1, minHeight: 56, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 11, lineHeight: "14px", fontWeight: active === t.href ? 700 : 600, color: active === t.href ? "#0E6B4E" : "#5B665F" }}
    >
      <svg {...icon}><path d={t.d} /></svg>
      {t.label}
    </Link>
  );
  return (
    <nav aria-label="Main" style={{ position: "sticky", bottom: 0, height: 76, boxSizing: "border-box", background: "#FFFFFF", borderTop: "1px solid #E4E0D6", display: "flex", alignItems: "center", padding: "0 8px" }}>
      {tab(tabs[0])}
      {tab(tabs[1])}
      <Link href="/add" aria-label="Add expense" style={{ flex: "0 0 72px", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ width: 56, height: 56, borderRadius: 28, background: "#0E6B4E", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </span>
      </Link>
      {tab(tabs[2])}
      {tab(tabs[3])}
    </nav>
  );
}

/** Phone-width screen: scrolling content with the bottom nav pinned under it. */
export function Screen({ active, children, nav = true }: { active?: string; children: ReactNode; nav?: boolean }) {
  return (
    <div style={{ width: "100%", maxWidth: 390, minHeight: "100dvh", display: "flex", flexDirection: "column", background: "#F5F3EE", color: "#1A211D", fontFamily: "Inter,system-ui,sans-serif" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 16, padding: "24px 20px 24px" }}>{children}</div>
      {nav && <BottomNav active={active} />}
    </div>
  );
}

export function BackLink({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <Link href="/" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, fontWeight: 600, color: "#0E6B4E" }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        Home
      </Link>
      <h1 style={{ margin: "0", fontSize: 26, lineHeight: "32px", fontWeight: 700, letterSpacing: "-0.02em" }}>{title}</h1>
      {sub && <p style={{ margin: "4px 0 0", fontSize: 14, lineHeight: "20px", color: "#5B665F" }}>{sub}</p>}
    </div>
  );
}

export const bankBadge: Record<string, { color: string; bg: string }> = {
  FirstBank: { color: "#1F4A7A", bg: "#E6EEF7" },
  OPay: { color: "#0B5D45", bg: "#E2F3EC" },
  Xara: { color: "#5B2A86", bg: "#F1E8F7" },
};
export const fallbackBadge = { color: "#3F4A43", bg: "#E9E5DA" };

export function Bar({ value, tone }: { value: number; tone: "ok" | "warn" | "over" }) {
  const color = { ok: "#0E6B4E", warn: "#B26A00", over: "#B3261E" }[tone];
  return (
    <div style={{ height: 8, borderRadius: 4, background: "#ECE8DD", marginTop: 6 }}>
      <div style={{ width: `${Math.min(100, value)}%`, height: 8, borderRadius: 4, background: color }} />
    </div>
  );
}

export function tone(spent: number, limit: number): "ok" | "warn" | "over" {
  if (limit > 0 && spent > limit) return "over";
  if (limit > 0 && spent / limit >= 0.8) return "warn";
  return "ok";
}

export function StatusChip({ t }: { t: "ok" | "warn" | "over" }) {
  if (t === "ok") return null;
  const s = t === "warn" ? { c: "#6B4100", b: "#FBEFD6", l: "Near limit" } : { c: "#8C1B14", b: "#FBE4E1", l: "Over" };
  return <span style={{ fontSize: 11, fontWeight: 700, color: s.c, background: s.b, borderRadius: 6, padding: "2px 6px", marginLeft: 4 }}>{s.l}</span>;
}
