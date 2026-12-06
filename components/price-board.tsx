import { CheckCircle2, Clock3, ExternalLink, ShieldAlert } from "lucide-react";
import { PriceSnapshotEntry } from "@/lib/data/pricing-snapshot";
import { pricingState } from "@/lib/pricing/validation";

function formatDateTime(value: string | null | undefined, locale: "zh" | "en") {
  if (!value || !Number.isFinite(Date.parse(value))) return locale === "zh" ? "暂无" : "Not available";
  return new Date(value).toLocaleString(locale === "zh" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Shanghai"
  });
}

const brandStyles: Record<string, string> = {
  OpenAI: "from-slate-950 to-slate-800",
  Anthropic: "from-orange-700 to-stone-700",
  腾讯混元: "from-blue-700 via-sky-600 to-cyan-600",
  DeepSeek: "from-blue-700 to-cyan-700",
  MiniMax: "from-fuchsia-700 to-pink-700",
  "豆包 / 方舟": "from-emerald-700 to-teal-700"
};

export function PriceBoard({ entries, locale }: { entries: PriceSnapshotEntry[]; locale: "zh" | "en" }) {
  const now = Date.now();
  const verifiedCount = entries.filter((entry) => pricingState(entry, now) === "verified").length;
  const latestAttempt = entries
    .map((entry) => entry.lastAttemptedAt ?? entry.verifiedAt)
    .sort((a, b) => +new Date(b) - +new Date(a))[0];
  const copy =
    locale === "zh"
      ? {
          eyebrow: "Pricing Radar",
          title: "旗舰模型价格雷达",
          description: "每家公司保留一个追踪型号，不保证已覆盖最新旗舰。自动解析不等于口径核验；不跨币种排名，请以官方适用条件为准。",
          checked: "最近检查",
          coverage: "口径已核验",
          input: "提取输入价（参考）",
          output: "提取输出价（参考）",
          verified: "口径已核验",
          stale: "历史数据 · 待更新",
          parsed: "已解析 · 口径待核验",
          unverified: "历史快照 · 未核验",
          successAt: "数据提取 / 快照时间",
          sourceAt: "官网文档日期",
          changedAt: "最近模型/价格变化",
          official: "查看官方页"
        }
      : {
          eyebrow: "Pricing Radar",
          title: "Flagship Model Pricing",
          description: "One tracked model per provider, not guaranteed to be the latest flagship. Parsed prices are not verified billing conditions. Check official terms; no cross-currency ranking.",
          checked: "Last check",
          coverage: "Conditions verified",
          input: "Extracted input (reference)",
          output: "Extracted output (reference)",
          verified: "Conditions verified",
          stale: "Historical · needs update",
          parsed: "Parsed · verify conditions",
          unverified: "Unverified snapshot",
          successAt: "Extraction / snapshot date",
          sourceAt: "Official document date",
          changedAt: "Last model/price change",
          official: "Official source"
        };

  return (
    <div className="mt-8 rounded-[2rem] border border-slate-200/70 bg-[linear-gradient(180deg,#f8fbff_0%,#f3f6fb_100%)] p-5">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="eyebrow">{copy.eyebrow}</div>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight text-ink">{copy.title}</h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{copy.description}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
            <div className="text-xs text-slate-500">{copy.checked}</div>
            <div className="mt-1 text-sm font-semibold text-ink">{formatDateTime(latestAttempt, locale)}</div>
          </div>
          <div className="rounded-2xl bg-white px-4 py-3 shadow-sm">
            <div className="text-xs text-slate-500">{copy.coverage}</div>
            <div className="mt-1 text-sm font-semibold text-ink">{verifiedCount} / {entries.length}</div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {entries.map((entry) => {
          const state = pricingState(entry, now);
          const isVerified = state === "verified";
          const brandStyle = brandStyles[entry.company] ?? "from-slate-800 to-slate-700";

          return (
            <article key={entry.company} className="overflow-hidden rounded-[1.9rem] border border-white/80 bg-white/95 shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
              <div className={`bg-gradient-to-r ${brandStyle} px-5 py-4 text-white`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-lg font-semibold tracking-tight">{entry.company}</div>
                    <div className="mt-1 text-sm text-white/80">{entry.product}</div>
                  </div>
                  <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur">{entry.basis}</span>
                </div>
              </div>

              <div className="p-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 px-4 py-4">
                    <div className="text-xs font-medium text-slate-500">{copy.input}</div>
                    <div className="mt-2 text-lg font-semibold tracking-tight text-ink">{entry.headlinePrice}</div>
                  </div>
                  <div className="rounded-2xl bg-slate-50 px-4 py-4">
                    <div className="text-xs font-medium text-slate-500">{copy.output}</div>
                    <div className="mt-2 text-lg font-semibold tracking-tight text-ink">{entry.secondaryPrice ?? "—"}</div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${isVerified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                    {isVerified ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
                    {copy[state]}
                  </span>
                  <a href={entry.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-ink">
                    {copy.official}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />{copy.successAt}</span>
                    <span className="font-medium text-slate-700">{formatDateTime(entry.parsedAt ?? entry.verifiedAt, locale)}</span>
                  </div>
                  {entry.officialUpdatedAt ? (
                    <div className="flex items-center justify-between gap-3"><span>{copy.sourceAt}</span><span>{formatDateTime(entry.officialUpdatedAt, locale)}</span></div>
                  ) : null}
                  {entry.priceChangedAt ? (
                    <div className="flex items-center justify-between gap-3"><span>{copy.changedAt}</span><span>{formatDateTime(entry.priceChangedAt, locale)}</span></div>
                  ) : null}
                </div>
                <p className="mt-3 text-xs leading-5 text-slate-500">{entry.note}</p>
                <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                  <summary className="cursor-pointer font-semibold text-slate-700">{locale === "zh" ? "查看证据与核验说明" : "Evidence and verification"}</summary>
                  <p className="mt-2 leading-5">{state === "stale" || state === "unverified"
                    ? locale === "zh" ? "当前展示历史参考值，尚无有效的近期口径核验。请打开官方页面确认。" : "Historical reference only. No valid recent verification; check the official page."
                    : entry.verificationMessage}</p>
                  <p className="mt-2 leading-5">{locale === "zh" ? "需确认：币种、每百万 token 单位、缓存命中、上下文档位、地域、批量与促销条件。" : "Verify currency, token unit, cache, context tier, region, batch and promotional conditions."}</p>
                  {entry.evidenceExcerpt && <blockquote className="mt-3 max-h-40 overflow-auto break-words border-l-2 border-slate-300 pl-3 leading-5">{entry.evidenceExcerpt}</blockquote>}
                </details>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}