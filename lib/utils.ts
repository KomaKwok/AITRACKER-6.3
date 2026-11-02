import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { enUS, zhCN } from "date-fns/locale";
import { Locale } from "@/lib/i18n";
import type { SourceTrack } from "@/lib/types";

const unreliableRecencySourceIds = new Set([
  "doubao-product-announcements",
  "doubao-model-announcements"
]);

export const FINANCE_SOURCE_IDS = new Set(["hf-finance-papers", "hf-finance-datasets"]);

export function sourceTrack(source: { track?: SourceTrack; sourceType: string; id?: string }): SourceTrack {
  if (source.track) return source.track;
  if (source.id && FINANCE_SOURCE_IDS.has(source.id)) return "finance";
  return source.sourceType === "Research" ? "research" : "product";
}

export function signalTrack(signal: { track?: SourceTrack; sourceId: string; category: string }): SourceTrack {
  if (signal.track) return signal.track;
  if (FINANCE_SOURCE_IDS.has(signal.sourceId) || signal.category === "Benchmark" || signal.category === "Dataset") return "finance";
  return signal.category === "Paper" ? "research" : "product";
}

export function isFinanceSignal(signal: { track?: SourceTrack; sourceId: string; category: string }) {
  return signalTrack(signal) === "finance";
}

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function dateTimestamp(value: string | null | undefined) {
  const timestamp = value ? Date.parse(value) : NaN;
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function formatRelativeDate(value: string | null, locale: Locale = "en") {
  if (value === null) return locale === "zh" ? "从未" : "Never";
  if (!value || !Number.isFinite(Date.parse(value))) return locale === "zh" ? "日期未知" : "Date unknown";

  return formatDistanceToNowStrict(parseISO(value), {
    addSuffix: true,
    locale: locale === "zh" ? zhCN : enUS
  });
}

export function formatDashboardTime(value: string | null, locale: Locale = "en") {
  if (!value) {
    return locale === "zh" ? "从未" : "Never";
  }

  return new Date(value).toLocaleTimeString(locale === "zh" ? "zh-CN" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: locale !== "zh",
    timeZone: "Asia/Shanghai"
  });
}

export function withinDays(date: string, days: number) {
  const timestamp = date ? Date.parse(date) : NaN;
  const age = Date.now() - timestamp;
  return Number.isFinite(timestamp) && age >= 0 && age <= days * 86400000;
}

export function hasReliableRecency(sourceId: string) {
  return !unreliableRecencySourceIds.has(sourceId);
}

export function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

export function scoreToTone(score: number) {
  if (score >= 80) {
    return "bg-emerald-500";
  }
  if (score >= 60) {
    return "bg-amber-500";
  }
  return "bg-slate-400";
}