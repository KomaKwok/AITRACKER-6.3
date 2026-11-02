import type { Signal, Tag } from "@/lib/types";

export type ReaderLocale = "zh" | "en";
export type ReaderView = "today" | "papers" | "pricing" | "brief" | "finance";
export type BriefItem = { signal: Signal; note: string };
export type ReaderState = {
  version: 1;
  companies: string[];
  topics: string[];
  readIds: string[];
  saved: Record<string, Signal>;
  brief: Record<string, BriefItem>;
  lastVisit: string | null;
  onboarded: boolean;
};
export const topics: Record<Tag, string> = {
  Agent: "智能体", Coding: "编程", Search: "搜索", Multimodal: "多模态",
  "Open Source": "开源", Enterprise: "企业应用", "Model Release": "模型发布",
  API: "API 接入", Infrastructure: "基础设施", Research: "研究论文", Finance: "金融数据"
};
export const presets = [
  { name: "产品与业务", en: "Product & business", description: "产品能力、应用场景与企业落地", tags: ["Agent", "Enterprise", "Multimodal"] },
  { name: "研发与工程", en: "Engineering", description: "API 变动、编程工具与基础设施", tags: ["API", "Coding", "Infrastructure", "Open Source"] },
  { name: "算法与研究", en: "Research", description: "论文、模型发布与多模态进展", tags: ["Research", "Model Release", "Multimodal"] },
  { name: "金融数据与评测", en: "Finance data", description: "金融数据集、benchmark 与评测方法发布", tags: ["Finance", "Research", "Open Source"] }
];
export const controlClass = "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 transition hover:border-teal-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-40";
export const primaryClass = "rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed disabled:opacity-40";
export function text(locale: ReaderLocale, zh: string, en: string) { return locale === "zh" ? zh : en; }
export function freshReaderState(): ReaderState {
  return { version: 1, companies: [], topics: [], readIds: [], saved: {}, brief: {}, lastVisit: null, onboarded: false };
}
export function safeUrl(value: string) {
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : null; } catch { return null; }
}
export function isSignal(value: unknown): value is Signal {
  if (!value || typeof value !== "object") return false;
  const s = value as Record<string, unknown>;
  return ["id", "title", "url", "company", "product", "summary", "publishedAt", "fetchedAt", "sourceId", "sourceName", "category"].every(key => typeof s[key] === "string")
    && typeof s.id === "string" && s.id.length > 0 && !!safeUrl(String(s.url))
    && Array.isArray(s.tags) && s.tags.every(tag => typeof tag === "string" && Object.hasOwn(topics, tag))
    && ["Official", "Research"].includes(String(s.sourceType))
    && ["Global", "China"].includes(String(s.region))
    && ["Feature", "Model", "Platform", "Deprecation", "Pricing", "Paper", "Benchmark", "Dataset"].includes(String(s.category))
    && ["titleZh", "externalId", "rawContentSnippet", "firstSeenAt", "track"].every(key => s[key] === undefined || typeof s[key] === "string")
    && typeof s.signalScore === "number" && Number.isFinite(s.signalScore)
    && (s.sourceRank === undefined || (typeof s.sourceRank === "number" && Number.isFinite(s.sourceRank)));
}
export function parseReaderState(raw: string | null): ReaderState {
  const state = freshReaderState();
  if (!raw) return state;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1) throw new Error("Unsupported reading data");
  const input = value as Record<string, unknown>;
  for (const key of ["companies", "topics", "readIds"] as const) {
    if (Array.isArray(input[key])) state[key] = [...new Set(input[key].filter((s): s is string => typeof s === "string"))].slice(0, 20000);
  }
  if (input.saved && typeof input.saved === "object") {
    state.saved = Object.fromEntries(Object.entries(input.saved).filter(([id, signal]) => isSignal(signal) && id === signal.id));
  }
  if (input.brief && typeof input.brief === "object") {
    state.brief = Object.fromEntries(Object.entries(input.brief).filter(([id, item]) => item && typeof item === "object" && isSignal(item.signal) && id === item.signal.id && typeof item.note === "string"));
  }
  state.onboarded = input.onboarded === true;
  state.lastVisit = typeof input.lastVisit === "string" && Number.isFinite(Date.parse(input.lastVisit)) ? input.lastVisit : null;
  return state;
}
export function isFinance(signal: Pick<Signal, "track" | "sourceId" | "category">) {
  return signal.track === "finance" || signal.category === "Benchmark" || signal.category === "Dataset" || signal.sourceId.startsWith("hf-finance-");
}
export function follows(signal: Signal, state: Pick<ReaderState, "companies" | "topics">) {
  return state.companies.includes(signal.company) || signal.tags.some(tag => state.topics.includes(tag));
}
export function titleOf(signal: Signal, locale: ReaderLocale) { return locale === "zh" && signal.titleZh ? signal.titleZh : signal.title; }
export function dateOf(value: string | null, locale: ReaderLocale) {
  if (!value || !Number.isFinite(Date.parse(value))) return text(locale, "日期未知", "Date unknown");
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-GB", { timeZone: "Asia/Shanghai", year: "numeric", month: "short", day: "numeric" }).format(new Date(value));
}
export function reasonFor(signal: Signal, locale: ReaderLocale) {
  const reasons: Record<string, [string, string]> = {
    Deprecation: ["接入提醒：核对下线日期与迁移要求。", "Integration: check retirement dates and migration requirements."],
    Pricing: ["选型提醒：核对计费条件及现有用量影响。", "Selection: review billing terms and usage impact."],
    Model: ["能力评估：结合自己的任务验证模型表现。", "Evaluation: validate model performance on your own tasks."],
    Paper: ["研究参考：阅读实验设置与局限，再判断可复用性。", "Research: review experiments and limitations before reuse."],
    Benchmark: ["评测参考：核对任务定义、数据来源与评分口径，再决定是否纳入内部评测。", "Evaluation: check task definitions, data provenance and scoring before adopting internally."],
    Dataset: ["数据参考：确认许可证、覆盖范围与数据质量，再用于训练或评测。", "Data: confirm license, coverage and quality before training or evaluation use."],
    Platform: ["工程参考：检查接入条件与平台兼容性。", "Engineering: check requirements and platform compatibility."]
  };
  const reason = reasons[signal.category] ?? ["应用参考：查看新能力是否适合当前业务场景。", "Application: assess relevance to your current workflow."];
  return reason[locale === "zh" ? 0 : 1];
}
function markdownText(value: string) { return value.replace(/[\\`*_{}\[\]<>#|!]/g, character => `\\${character}`).replace(/\r?\n/g, " "); }
export function buildMarkdown(items: BriefItem[], heading: string, group: "company" | "topic", locale: ReaderLocale, now = new Date()) {
  const groups = new Map<string, BriefItem[]>();
  for (const item of items) {
    const key = group === "company" ? item.signal.company : item.signal.tags[0] ?? "Research";
    const label = group === "topic" && locale === "zh" ? topics[key as Tag] ?? key : key;
    groups.set(label, [...(groups.get(label) ?? []), item]);
  }
  const lines = [`# ${markdownText(heading.trim() || text(locale, "AI 动态简报", "AI briefing"))}`, "", `${text(locale, "整理日期", "Prepared")}: ${dateOf(now.toISOString(), locale)}`, "", text(locale, "摘要为辅助整理，请以原文为准。个人备注不代表来源观点。", "Summaries are reading aids; verify against originals. Personal notes are not source statements."), ""];
  for (const [label, entries] of groups) {
    lines.push(`## ${markdownText(label)}`, "");
    entries.forEach(({ signal, note }) => {
      const url = safeUrl(signal.url);
      lines.push(`### ${markdownText(titleOf(signal, locale))}`, "", markdownText(signal.summary), "", `${text(locale, "来源", "Source")}: ${markdownText(signal.sourceName)} · ${text(locale, "发布日期", "Published")}: ${dateOf(signal.publishedAt, locale)}`, "");
      if (url) lines.push(`[${text(locale, "查看原文", "Read original")}](${url.replace(/\(/g, "%28").replace(/\)/g, "%29")})`, "");
      if (note.trim()) lines.push(`> ${text(locale, "我的备注", "My note")}: ${markdownText(note)}`, "");
    });
  }
  return lines.join("\n");
}
export function downloadFile(content: string, name: string, mime = "text/markdown;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}