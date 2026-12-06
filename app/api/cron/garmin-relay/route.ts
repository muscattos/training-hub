import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { relayToGarmin, validateRelayRequest } from "@/lib/garmin/relay";

// Runs in iad1 (vercel.json "functions"): Garmin refuses token requests from dub1. See lib/garmin/relay.ts.
export const maxDuration = 30;

/** Which region this function runs in, to check the vercel.json pin. No data, no auth needed. */
export function GET() {
  return NextResponse.json({ region: process.env.VERCEL_REGION ?? null });
}

/** Forward one Garmin API call. Server-to-server only: bearer CRON_SECRET, Garmin URLs only. */
export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const req = validateRelayRequest(await request.json().catch(() => null));
  if (!req) return NextResponse.json({ error: "bad request" }, { status: 400 });
  return relayToGarmin(req);
}
