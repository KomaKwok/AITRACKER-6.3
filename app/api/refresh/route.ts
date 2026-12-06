import { after, NextRequest, NextResponse } from "next/server";
import { ensureRefreshCooldownRestored, refreshJob } from "@/lib/radar/refresh-job";
import { isAllowedRefreshRequest } from "@/lib/radar/refresh-origin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  await ensureRefreshCooldownRestored();
  return NextResponse.json(refreshJob.status(), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isAllowedRefreshRequest(request.headers, request.nextUrl.origin)) {
    return NextResponse.json({ message: "Cross-site refresh is not allowed" }, { status: 403 });
  }
  await ensureRefreshCooldownRestored();
  const before = refreshJob.status();
  const reused = before.state !== "running" && (before.retryAfterSeconds ?? 0) > 0;
  const job = refreshJob.start(request.nextUrl.searchParams.get("mode") === "auto");
  after(() => job);
  const status = refreshJob.status();
  return NextResponse.json({ ...status, reused }, {
    status: status.state === "running" ? 202 : 200,
    headers: {
      "Cache-Control": "no-store",
      ...(status.retryAfterSeconds ? { "Retry-After": String(status.retryAfterSeconds) } : {})
    }
  });
}
