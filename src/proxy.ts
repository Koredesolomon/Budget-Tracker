export { auth as proxy } from "@/auth";

export const config = {
  // Protect everything except auth routes, static files and the sign-in page.
  matcher: ["/((?!api/auth|api/health|api/alerts|api/cron|_next/static|_next/image|favicon.ico|icon|apple-icon|signin).*)"],
};
