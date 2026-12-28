import { NextResponse } from "next/server";
import { refreshFxRates } from "@/actions/admin";

export const runtime = "nodejs";

/** Scheduled FX refresh. Protect with CRON_SECRET in production. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await refreshFxRates();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
