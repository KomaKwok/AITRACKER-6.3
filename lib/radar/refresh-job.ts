import { refreshRadarDataWithOptions } from "@/lib/radar/fetchers";
import { refreshPricingSnapshot } from "@/lib/pricing/refresh";
import { readStore } from "@/lib/data/store";
import type { RadarStore } from "@/lib/types";

export interface RefreshStatus {
  state: "idle" | "running" | "success" | "partial" | "error";
  completedAt?: string;
  report?: RadarStore["refreshReport"];
  pricingFailed?: boolean;
  pricingNeedsReview?: boolean;
  retryAfterSeconds?: number;
  reused?: boolean;
}

export interface RefreshCoordinatorOptions {
  cooldownMs?: number;
  errorCooldownMs?: number;
}

export function getRefreshCooldownMs() {
  const minutes = Number(process.env.REFRESH_COOLDOWN_MINUTES);
  return (Number.isFinite(minutes) && minutes >= 1 ? minutes : 360) * 60000;
}

// This coordinator protects one Node process; multi-instance deployments need a shared lock.
export function createRefreshCoordinator(
  run: () => Promise<Omit<RefreshStatus, "completedAt">>,
  now = Date.now,
  { cooldownMs = 10 * 60000, errorCooldownMs = 60000 }: RefreshCoordinatorOptions = {}
) {
  let status: RefreshStatus = { state: "idle" };
  let job: Promise<void> | undefined;
  let nextAllowedAt = 0;
  return {
    status: (): RefreshStatus => ({ ...status, retryAfterSeconds: Math.max(0, Math.ceil((nextAllowedAt - now()) / 1000)) }),
    // Restores the cooldown after a process restart from the last persisted successful refresh.
    restore(lastCompletedAt: string | null | undefined) {
      const completed = lastCompletedAt ? Date.parse(lastCompletedAt) : NaN;
      if (job || !Number.isFinite(completed) || completed > now()) return;
      nextAllowedAt = Math.max(nextAllowedAt, completed + cooldownMs);
      if (status.state === "idle" && nextAllowedAt > now()) status = { state: "success", completedAt: new Date(completed).toISOString() };
    },
    start(_automatic = false) {
      if (job) return job;
      if (now() < nextAllowedAt) return Promise.resolve();
      nextAllowedAt = now() + cooldownMs;
      status = { state: "running" };
      job = Promise.resolve().then(run).then((result) => {
        status = { ...result, completedAt: new Date(now()).toISOString() };
        nextAllowedAt = now() + (result.state === "error" ? errorCooldownMs : cooldownMs);
      }).catch((error) => {
        console.error("[refresh] Job failed", error);
        status = { state: "error", completedAt: new Date(now()).toISOString() };
        nextAllowedAt = now() + errorCooldownMs;
      }).finally(() => { job = undefined; });
      return job;
    }
  };
}

async function runRefresh(): Promise<RefreshStatus> {
  const [radar, pricing] = await Promise.allSettled([
    refreshRadarDataWithOptions(), refreshPricingSnapshot()
  ]);
  if (radar.status === "rejected") throw radar.reason;
  const report = radar.value.refreshReport;
  const pricingFailed = pricing.status === "rejected" || pricing.value.parsedCount < pricing.value.entries.length;
  const pricingNeedsReview = pricing.status === "fulfilled" && pricing.value.verifiedCount < pricing.value.entries.length;
  return {
    state: !report?.successfulSources ? "error" : report.failedSources || report.emptySources || pricingFailed || pricingNeedsReview ? "partial" : "success",
    report, pricingFailed, pricingNeedsReview
  };
}

const globalJobs = globalThis as typeof globalThis & {
  radarRefreshJob?: ReturnType<typeof createRefreshCoordinator>;
  radarRefreshRestore?: Promise<void>;
};
export const refreshJob = globalJobs.radarRefreshJob ??= createRefreshCoordinator(runRefresh, Date.now, { cooldownMs: getRefreshCooldownMs() });

export function ensureRefreshCooldownRestored() {
  return globalJobs.radarRefreshRestore ??= readStore()
    .then((store) => refreshJob.restore(store.lastUpdatedAt))
    .catch((error) => console.warn("[refresh] Could not restore cooldown", error));
}