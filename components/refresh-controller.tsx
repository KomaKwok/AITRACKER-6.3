"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RefreshStatus } from "@/lib/radar/refresh-job";

const RefreshContext = createContext<{ busy: boolean; ready: boolean; refresh: () => void } | null>(null);
export function useFeedRefresh() {
  const context = useContext(RefreshContext);
  if (!context) throw new Error("Missing refresh controller");
  return context;
}

function isRefreshStatus(value: unknown): value is RefreshStatus {
  if (!value || typeof value !== "object" || !("state" in value)) return false;
  return ["idle", "running", "success", "partial", "error"].includes(String(value.state));
}

export function RefreshController({ children, locale }: { children: React.ReactNode; locale: "zh" | "en" }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<RefreshStatus | null>(null);
  const active = useRef<AbortController | null>(null);
  const nextAutomaticCheck = useRef(0);
  const zh = locale === "zh";

  const refresh = useCallback(async (automatic = false) => {
    if (active.current || (automatic && Date.now() < nextAutomaticCheck.current)) return;
    const controller = new AbortController();
    active.current = controller;
    setRunning(true);
    const request = async (method: "GET" | "POST") => {
      const response = await fetch(`/api/refresh${automatic ? "?mode=auto" : ""}`, {
        method, cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
      });
      if (!response.ok) throw new Error("Refresh request failed");
      const payload: unknown = await response.json();
      if (!isRefreshStatus(payload)) throw new Error("Invalid refresh status");
      return payload;
    };
    try {
      let status = await request("POST");
      const deadline = Date.now() + 4 * 60000;
      while (status.state === "running") {
        if (Date.now() > deadline) throw new Error("Refresh is taking too long");
        await new Promise<void>((resolve, reject) => {
          const abort = () => { clearTimeout(timer); reject(new Error("Aborted")); };
          const timer = setTimeout(() => { controller.signal.removeEventListener("abort", abort); resolve(); }, 3000);
          controller.signal.addEventListener("abort", abort, { once: true });
          if (controller.signal.aborted) abort();
        });
        status = await request("GET");
      }
      if (controller.signal.aborted) return;
      nextAutomaticCheck.current = Date.now() + Math.max(60, status.retryAfterSeconds ?? 600) * 1000;
      setResult(status);
      if (!status.reused) startTransition(() => router.refresh());
    } catch {
      if (!controller.signal.aborted) {
        nextAutomaticCheck.current = Date.now() + 60000;
        setResult({ state: "error" });
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted) setRunning(false);
    }
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) void refresh(true); });
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(true); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      active.current?.abort();
      active.current = null;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const busy = running || pending;
  const report = result?.report;
  let message = zh ? "已展示保存的数据，请留意各条目的原始日期。" : "Showing saved data. Check each item's source date.";
  if (busy) message = zh ? "正在后台检查更新，你可以继续阅读；完成后自动更新内容。" : "Checking in the background. Keep reading while the feed updates.";
  else if (result?.state === "error") message = zh ? "本次未能获取最新资讯，已保留现有内容；稍后可重试。" : "Latest updates unavailable. Saved content remains available; retry shortly.";
  else if (result?.reused) {
    const minutes = Math.ceil((result.retryAfterSeconds ?? 0) / 60);
    const wait = minutes >= 60 ? `${Math.floor(minutes / 60)} 小时${minutes % 60 ? ` ${minutes % 60} 分钟` : ""}` : `${minutes} 分钟`;
    const checkedAt = result.completedAt ? new Date(result.completedAt).toLocaleString("zh-CN", { hour12: false }) : "";
    message = zh
      ? `资讯已是最近一次更新${checkedAt ? `（${checkedAt}）` : ""}的结果，约 ${wait}后访问会自动检查新资讯。`
      : "Showing the latest refresh. The next automatic check runs after the cooldown.";
  }
  else if (report) message = zh
    ? `本轮新增 ${report.newSignals} 条，内容变化 ${report.changedSignals} 条。${result?.state === "partial" ? " 部分来源或价格口径尚未核实，请查看对应状态。" : ""}`
    : `${report.newSignals} new items, ${report.changedSignals} changed items.${result?.state === "partial" ? " Some sources or pricing conditions need verification." : ""}`;

  return <RefreshContext.Provider value={{ busy, ready: true, refresh: () => void refresh() }}>
    <div role="status" aria-live="polite" className="mx-auto mb-4 max-w-7xl rounded-2xl border border-slate-200 bg-white/80 px-5 py-3 text-sm text-slate-600">{message}</div>
    {children}
  </RefreshContext.Provider>;
}
