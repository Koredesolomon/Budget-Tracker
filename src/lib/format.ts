export function naira(kobo: number, opts: { sign?: boolean; decimals?: boolean } = {}) {
  const abs = Math.abs(kobo) / 100;
  const hasFraction = opts.decimals ?? !Number.isInteger(abs);
  const body = abs.toLocaleString("en-NG", {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
  const sign = opts.sign ? (kobo < 0 ? "−" : "+") : kobo < 0 ? "−" : "";
  return `${sign}₦${body}`;
}

export function pct(part: number, whole: number) {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 100);
}

export function dayLabel(d: Date, now = new Date()) {
  const fmt = (x: Date) => x.toDateString();
  const short = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (fmt(d) === fmt(now)) return `Today, ${short}`;
  if (fmt(d) === fmt(y)) return `Yesterday, ${short}`;
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/** "5k transport" -> 500000 kobo + "transport". Supports k, m, commas and decimals. */
export function parseQuick(text: string): { amountKobo: number | null; rest: string } {
  const m = text.match(/(\d[\d,]*(?:\.\d+)?)\s*([km])?\b/i);
  if (!m) return { amountKobo: null, rest: text.trim() };
  let n = parseFloat(m[1].replace(/,/g, ""));
  const unit = m[2]?.toLowerCase();
  if (unit === "k") n *= 1_000;
  if (unit === "m") n *= 1_000_000;
  const rest = (text.slice(0, m.index) + " " + text.slice((m.index ?? 0) + m[0].length)).replace(/\s+/g, " ").trim();
  return { amountKobo: Math.round(n * 100), rest };
}
