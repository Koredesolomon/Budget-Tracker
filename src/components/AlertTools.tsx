"use client";

import { useActionState, useState } from "react";
import { generateAlertKey, testAlert, type KeyState } from "@/lib/actions";

const field = { height: 48, boxSizing: "border-box", border: "1px solid #CFCABD", borderRadius: 12, padding: "0 14px", fontSize: 14, color: "#1A211D", background: "#F5F3EE", minWidth: 0 } as const;
const btn = { minHeight: 44, padding: "0 14px", borderRadius: 12, border: "1px solid #CFCABD", background: "#FFFFFF", color: "#1A211D", fontSize: 13, fontWeight: 700, cursor: "pointer" } as const;
const label = { fontSize: 13, fontWeight: 600, color: "#3F4A43" } as const;

export function KeyPanel({ last4 }: { last4: string | null }) {
  const [state, action, pending] = useActionState<KeyState, FormData>(() => generateAlertKey(), null);
  const [copied, setCopied] = useState(false);
  const shown = state?.key ?? (last4 || state?.last4 ? `••••••••••••${state?.last4 ?? last4}` : "No key yet");
  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label htmlFor="key" style={label}>Secret key</label>
      <div style={{ display: "flex", gap: 8 }}>
        <input id="key" readOnly value={shown} style={{ ...field, flex: 1 }} />
        {state?.key && (
          <button
            type="button"
            style={btn}
            onClick={async () => {
              await navigator.clipboard.writeText(state.key!);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        )}
        <button type="submit" style={btn} disabled={pending}>{last4 || state?.key ? "New key" : "Create key"}</button>
      </div>
      <div role="status" style={{ fontSize: 12, color: state?.key ? "#8C1B14" : "#5B665F" }}>
        {state?.key ? "Copy this key now. It is shown once, and a new key replaces the old one." : "The full key is only shown when you create it."}
      </div>
    </form>
  );
}

export function TestAlert() {
  const [result, action, pending] = useActionState<string | null, FormData>(testAlert, null);
  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <label htmlFor="sample" style={label}>Try a sample alert (nothing is saved)</label>
      <input id="sample" name="sample" defaultValue="FirstBank: Debit NGN 1,500.00 on 09-Dec. Bal NGN 85,610.00" style={{ ...field, background: "#FFFFFF" }} />
      <button type="submit" style={{ ...btn, background: "#0E6B4E", color: "#FFFFFF", border: 0 }} disabled={pending}>Send test alert</button>
      {result && <div role="status" style={{ fontSize: 13, color: "#0A4F3A", background: "#DCEEE6", borderRadius: 12, padding: "10px 12px" }}>{result}</div>}
    </form>
  );
}
