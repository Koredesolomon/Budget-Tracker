import { timingSafeEqual } from "node:crypto";
import { syncAll } from "@/lib/gmail";

// Called every 15 minutes by a Vercel Schedule (see vercel.json) with `Authorization: Bearer $CRON_SECRET`.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const ok = !!secret && secret.length >= 16 && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return new Response("Unauthorized", { status: 401 });
  const r = await syncAll();
  return Response.json({ ok: true, ...r });
}
