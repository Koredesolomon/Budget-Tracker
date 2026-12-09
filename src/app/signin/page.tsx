import { signIn } from "@/auth";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main
      style={{
        width: "100%",
        maxWidth: 480,
        minHeight: "100dvh",
        boxSizing: "border-box",
        padding: "96px 24px",
        background: "#F5F3EE",
        color: "#1A211D",
        display: "flex",
        flexDirection: "column",
        gap: 24,
      }}
    >
      <h1 style={{ margin: 0, fontSize: 26, lineHeight: "32px", fontWeight: 700 }}>
        Expense and Budget Tracker
      </h1>
      <p style={{ margin: 0, fontSize: 14, lineHeight: "20px", color: "#5B665F" }}>
        Sign in with your Google account to track spending by bank and category.
      </p>
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
      >
        <button
          type="submit"
          style={{
            width: "100%",
            minHeight: 52,
            borderRadius: 16,
            background: "#FFFFFF",
            color: "#1A211D",
            border: "1px solid #CFCABD",
            fontSize: 16,
            fontWeight: 700,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
          }}
        >
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
          Continue with Google
        </button>
      </form>
    </main>
  );
}
