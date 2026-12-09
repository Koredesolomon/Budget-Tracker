import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { Suspense } from "react";
import { db } from "@/db";
import { alertKeys, gmailConnections, rules } from "@/db/schema";
import { KeyPanel, TestAlert } from "@/components/AlertTools";
import { BackLink, Screen } from "@/components/Shell";
import { addCategory, addRule, deleteAccount, deleteRule, disconnectGmail, saveSenders, signOutAction, syncNow } from "@/lib/actions";
import { ensureDefaults, getCategories, requireUserId } from "@/lib/data";

export const metadata = { title: "Settings" };

const card = { background: "#FFFFFF", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 14 } as const;
const h2 = { margin: 0, fontSize: 15, lineHeight: "22px", fontWeight: 700 } as const;
const field = { height: 48, boxSizing: "border-box", border: "1px solid #CFCABD", borderRadius: 12, padding: "0 14px", fontSize: 14, color: "#1A211D", background: "#FFFFFF", minWidth: 0 } as const;
const btn = { minHeight: 44, padding: "0 14px", borderRadius: 12, border: "1px solid #CFCABD", background: "#FFFFFF", color: "#1A211D", fontSize: 13, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" } as const;
const label = { fontSize: 13, fontWeight: 600, color: "#3F4A43" } as const;

const gmailNotes: Record<string, string> = {
  connected: "Gmail connected. Recent bank emails were checked.",
  denied: "Gmail access was not approved.",
  state: "That sign-in link expired. Try connecting again.",
  token: "Google would not complete the connection. Try again.",
  scope: "Google did not grant read access to Gmail. Tick the Gmail permission and try again.",
};

export default function SettingsPage(props: PageProps<"/settings">) {
  return (
    <Suspense fallback={<Screen><p>Loading…</p></Screen>}>
      <Settings searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Settings({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { error, gmail } = await searchParams;
  const userId = await requireUserId();
  await ensureDefaults(userId);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const [cats, ruleRows, [keyRow], [gm]] = await Promise.all([
    getCategories(userId),
    db.select().from(rules).where(eq(rules.userId, userId)),
    db.select().from(alertKeys).where(eq(alertKeys.userId, userId)).limit(1),
    db.select().from(gmailConnections).where(eq(gmailConnections.userId, userId)).limit(1),
  ]);
  const catName = new Map(cats.map((c) => [c.id, c.name]));

  const steps = [
    "Open Shortcuts, then Automation, then New, then Message.",
    "Set Message From to your bank's sender name, such as FirstBank or OPay.",
    "Add Get Contents of URL: POST the message text to the alert address, with the header Authorization: Bearer <your key>.",
    "Choose Run Immediately and turn off Ask Before Running.",
    "Send yourself a real bank alert, with the phone locked, and time how long it takes to appear.",
  ];

  return (
    <Screen>
      <BackLink title="Settings" />

      <div style={card}>
        <h2 style={h2}>iPhone alert capture</h2>
        <p style={{ margin: 0, fontSize: 13, lineHeight: "18px", color: "#5B665F" }}>A Shortcuts automation sends each bank SMS here as it arrives. Set it up once per bank.</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label htmlFor="addr" style={label}>Alert address</label>
          <input id="addr" readOnly value={`${proto}://${host}/api/alerts`} style={{ ...field, background: "#F5F3EE" }} />
        </div>
        <KeyPanel last4={keyRow?.last4 ?? null} />
        <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }}>
          {steps.map((s, i) => (
            <li key={i} style={{ display: "flex", gap: 10, fontSize: 13, lineHeight: "18px" }}>
              <span aria-hidden="true" style={{ flex: "0 0 22px", height: 22, borderRadius: 11, background: "#DCEEE6", color: "#0A4F3A", fontWeight: 700, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <div style={{ fontSize: 13, lineHeight: "18px", color: "#3F4A43", background: "#F5F3EE", borderRadius: 12, padding: "10px 12px" }}>
          <b>Android:</b> install an SMS forwarder app that can call a webhook. Filter on your bank&apos;s sender name, POST the message text to the alert address, and add the header Authorization: Bearer &lt;your key&gt;.
        </div>
        <TestAlert />
      </div>

      <div style={card}>
        <h2 style={h2}>Bank emails (Gmail)</h2>
        <p style={{ margin: 0, fontSize: 13, lineHeight: "18px", color: "#5B665F" }}>Read-only access. The app looks for alert emails from your banks every 15 minutes and whenever you open Home. It never sends, deletes or changes mail.</p>
        {typeof gmail === "string" && gmailNotes[gmail] && <div role="status" style={{ fontSize: 13, color: gmail === "connected" ? "#0A4F3A" : "#8C1B14", background: gmail === "connected" ? "#DCEEE6" : "#FBE4E1", borderRadius: 12, padding: "10px 12px" }}>{gmailNotes[gmail]}</div>}
        {gm ? (
          <>
            <div style={{ fontSize: 14 }}>Connected as <b style={{ overflowWrap: "anywhere" }}>{gm.email}</b></div>
            <div style={{ fontSize: 13, color: gm.lastError ? "#8C1B14" : "#5B665F" }}>
              {gm.lastError ?? (gm.lastSyncAt ? `Last checked ${gm.lastSyncAt.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Not checked yet")}
            </div>
            <form action={syncNow}><button type="submit" style={{ ...btn, width: "100%" }}>Check now</button></form>
            <form action={saveSenders} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label htmlFor="senders" style={label}>Sender names or domains to read</label>
              <input id="senders" name="senders" defaultValue={gm.senders} style={field} />
              <div style={{ fontSize: 12, color: "#5B665F" }}>Comma separated, for example firstbank.com.ng, opay. Check the From address on a real alert and add it here if it is missing.</div>
              <button type="submit" style={btn}>Save senders</button>
            </form>
            <form action={disconnectGmail}><button type="submit" style={{ ...btn, width: "100%", color: "#8C1B14" }}>Disconnect Gmail</button></form>
          </>
        ) : (
          <a href="/api/gmail/connect" style={{ ...btn, background: "#0E6B4E", color: "#FFFFFF", border: 0 }}>Connect Gmail</a>
        )}
      </div>

      <div style={card}>
        <h2 style={h2}>Categories and rules</h2>
        <div style={{ fontSize: 13, color: "#5B665F" }}>A rule files matching alerts and quick-adds under a category, so they skip Needs review.</div>
        {ruleRows.length === 0 && <div style={{ fontSize: 14 }}>No rules yet. Example: &quot;SMS alert fee&quot; goes to Bank charges</div>}
        {ruleRows.map((r) => (
          <form key={r.id} action={deleteRule} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
            <input type="hidden" name="id" value={r.id} />
            <span style={{ overflowWrap: "anywhere" }}>&quot;{r.keyword}&quot; goes to <b>{catName.get(r.categoryId)}</b></span>
            <button type="submit" style={btn} aria-label={`Remove rule ${r.keyword}`}>Remove</button>
          </form>
        ))}
        <form action={addRule} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="kw" style={label}>New rule: text contains</label>
          <input id="kw" name="keyword" required placeholder="SMS alert fee" style={field} />
          <label htmlFor="rc" style={label}>Category</label>
          <select id="rc" name="categoryId" required style={field}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="submit" style={btn}>Add rule</button>
        </form>
        <form action={addCategory} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
            <label htmlFor="cn" style={label}>New category</label>
            <input id="cn" name="name" required style={field} />
          </div>
          <button type="submit" style={btn}>Add</button>
        </form>
      </div>

      <div style={card}>
        <h2 style={h2}>Your data</h2>
        <a href="/api/recap/export?p=all" download style={btn}>Export CSV</a>
        <form action={signOutAction}><button type="submit" style={{ ...btn, width: "100%" }}>Sign out</button></form>
        <form action={deleteAccount} style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: "1px solid #EEEAE0", paddingTop: 14 }}>
          <label htmlFor="confirm" style={label}>Delete account: type DELETE to remove all your data</label>
          <input id="confirm" name="confirm" autoComplete="off" style={field} aria-describedby={error ? "cerr" : undefined} />
          {error === "confirm" && <div id="cerr" role="alert" style={{ fontSize: 13, color: "#8C1B14" }}>Type DELETE exactly to confirm.</div>}
          <button type="submit" style={{ ...btn, background: "#FBE4E1", color: "#8C1B14", border: "1px solid #F2B8B2" }}>Delete account</button>
        </form>
      </div>
    </Screen>
  );
}
