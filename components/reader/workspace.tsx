"use client";

import Link from "next/link";
import type { Route } from "next";
import { ArrowUpRight, BookOpen, FileText, Radio, Sparkles } from "lucide-react";
import type { Signal, Source } from "@/lib/types";
import { ReaderFeed, ReaderCard } from "@/components/reader/feed";
import { ReaderPreferences } from "@/components/reader/preferences";
import { ReaderBrief } from "@/components/reader/brief";
import { FinanceFeed, FinanceRow } from "@/components/reader/finance";
import { useReader } from "@/components/reader/state";
import { controlClass, dateOf, follows, isFinance, isSignal, text, type ReaderLocale, type ReaderView } from "@/components/reader/model";

type WorkspaceProps = {
  signals: Signal[];
  sources: Source[];
  lastUpdatedAt: string | null;
  locale: ReaderLocale;
  view: ReaderView | "signals";
  pricing?: React.ReactNode;
  initial?: Record<string, string>;
};
export function ReaderWorkspace({ signals, sources, lastUpdatedAt, locale, view, pricing, initial }: WorkspaceProps) {
  const { state, ready, previousVisit } = useReader();
  const valid = Array.isArray(signals) ? signals.filter(isSignal) : [];
  const finance = valid.filter(isFinance);
  const news = valid.filter(signal => signal.category !== "Paper" && !isFinance(signal));
  const papers = [...new Map(valid.filter(signal => signal.category === "Paper" && !isFinance(signal)).map(signal => [signal.externalId ?? signal.title.toLowerCase(), signal])).values()];
  const companies = [...new Set(valid.map(signal => signal.company))];
  const activeSources = sources.filter(source => source.active);
  const attentionSources = activeSources.filter(source => source.lastFetchStatus === "error" || !source.lastSuccessfulAt || !Number.isFinite(Date.parse(source.lastSuccessfulAt)) || Date.now() - Date.parse(source.lastSuccessfulAt) > 48 * 3600000);
  const newSinceVisit = previousVisit ? valid.filter(signal => Date.parse(signal.firstSeenAt ?? signal.fetchedAt) > Date.parse(previousVisit)) : [];
  const recent = news.filter(signal => {
    const age = Date.now() - Date.parse(signal.publishedAt);
    return Number.isFinite(age) && age >= 0 && age < 30 * 86400000 && !signal.sourceId.startsWith("doubao-");
  }).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const selected: Signal[] = [];
  const seenCompanies = new Set<string>();
  for (const signal of recent) {
    if (seenCompanies.has(signal.company)) continue;
    selected.push(signal); seenCompanies.add(signal.company);
    if (selected.length === 3) break;
  }
  for (const signal of recent) {
    if (selected.length === 3) break;
    if (!selected.some(item => item.id === signal.id)) selected.push(signal);
  }
  const paperPicks = [...papers].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 3);
  const savedNews = [...new Map([...Object.values(state.saved).filter(signal => signal.category !== "Paper" && !isFinance(signal)), ...news].map(signal => [signal.id, signal])).values()];
  const savedPapers = [...new Map([...Object.values(state.saved).filter(signal => signal.category === "Paper" && !isFinance(signal)), ...papers].map(signal => [signal.id, signal])).values()];
  const savedFinance = [...new Map([...Object.values(state.saved).filter(isFinance), ...finance].map(signal => [signal.id, signal])).values()];
  return <div>
    <ReaderPreferences companies={companies} locale={locale} />
    {view === "pricing" ? <section><PageHeading title={text(locale, "模型价格与选型参考", "Model pricing reference")} description={text(locale, "独立查看计费信息与核验依据。不同币种、上下文和缓存条件不可直接比较。", "Review pricing and evidence separately. Currency, context and caching conditions are not directly comparable.")} />{pricing}</section>
      : view === "brief" ? <ReaderBrief locale={locale} />
      : view === "finance" ? <section className="space-y-6"><PageHeading title={text(locale, "金融数据集与 Benchmark 发布跟踪", "Finance dataset & benchmark releases")} description={text(locale, "跟踪近期公开发布的金融领域数据集、评测基准与评测方法。按原始发布日期排序，区分论文发布与数据集 Hub 两条来源线，不混排到产品动态与 AI 简报。", "Track recently published finance datasets, benchmarks and evaluation protocols. Sorted by original release date, separating paper releases from the dataset hub, and kept apart from product updates and the AI brief.")} /><FinanceFeed signals={savedFinance} sources={sources} locale={locale} /></section>
      : view === "papers" ? <section className="space-y-6"><PageHeading title={text(locale, "研究论文", "Research papers")} description={text(locale, "区分社区热门与最新发布，按发布日期浏览，不混用不同来源的排名。摘要帮助筛选，实验结论请以论文为准。", "Browse community-trending and recently published work by date, without merging source rankings. Verify experimental claims in the papers.")} /><ReaderFeed signals={savedPapers} locale={locale} papers /></section>
      : view === "signals" ? <section className="space-y-6"><PageHeading title={text(locale, "发现与你相关的 AI 动态", "Discover AI updates relevant to you")} description={text(locale, "搜索公司、模型与主题；关注和未读帮助你少看重复信息。论文与价格已移至独立入口。", "Search companies, models and topics. Follows and unread filters reduce repeat reading. Papers and pricing have their own pages.")} /><ReaderFeed signals={savedNews} locale={locale} initial={initial} /></section>
      : <div className="space-y-8">
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4"><PageHeading title={text(locale, "今天，哪些 AI 变化值得看？", "Which AI changes matter today?")} description={text(locale, "用 5 分钟了解变化，把值得跟进的内容带回工作。", "Catch up in five minutes and bring useful insights into your work.")} /><Link href="/sources" className="mb-1 flex items-center gap-2 text-xs text-slate-500"><span className={`h-2 w-2 rounded-full ${attentionSources.length ? "bg-amber-500" : "bg-teal-500"}`} />{text(locale, "最近成功收录", "Last collected")}: {dateOf(lastUpdatedAt, locale)}<ArrowUpRight className="h-3 w-3" /></Link></div>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { icon: Sparkles, label: text(locale, "上次访问后收录", "Collected since last visit"), value: !ready ? "…" : previousVisit ? newSinceVisit.length : text(locale, "首次", "New"), hint: previousVisit ? `${text(locale, "基于收录日期，自", "Since collection date")} ${dateOf(previousVisit, locale)}` : text(locale, "从这次访问开始记录，不等于已读", "Visits and read state are tracked separately") },
              { icon: Radio, label: text(locale, "关注的未读", "Following, unread"), value: ready ? valid.filter(signal => follows(signal, state) && !state.readIds.includes(signal.id)).length : "…", hint: text(locale, "按公司或主题匹配", "Matches company or topic") },
              { icon: BookOpen, label: text(locale, "来源需关注", "Sources to check"), value: `${attentionSources.length} / ${activeSources.length}`, hint: text(locale, "失败、未成功或 48 小时未更新", "Failed, never succeeded, or older than 48h") },
              { icon: FileText, label: text(locale, "已选入简报", "In your briefing"), value: ready ? Object.keys(state.brief).length : "…", hint: text(locale, "添加备注后即可复制或导出", "Add notes, then copy or export") }
            ].map(item => <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between gap-2 text-xs text-slate-500"><span>{item.label}</span><item.icon className="h-4 w-4 text-teal-700" /></div><p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{item.value}</p><p className="mt-2 text-xs leading-5 text-slate-400">{item.hint}</p></div>)}
          </div>
          {attentionSources.length > 0 && <p className="mt-3 text-xs leading-6 text-amber-800">{text(locale, "部分来源尚未获得近期成功结果，现有内容可能不是最新。", "Some sources lack recent successful results; saved content may not be current.")} <Link href="/sources" className="underline">{text(locale, "查看来源状态", "View source status")}</Link></p>}
        </section>
        <section><SectionTitle title={text(locale, "值得关注", "Worth a look")} subtitle={text(locale, "近 30 天的不同公司动态，不是人工评审榜单", "Recent updates across companies, not an editorial ranking")} />{selected.length ? <div className="grid gap-4 lg:grid-cols-3">{selected.map(signal => <ReaderCard key={signal.id} signal={signal} locale={locale} featured />)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">{text(locale, "近 30 天暂无可核实日期的动态，以下保留历史资讯供查阅。", "No reliably dated updates in the last 30 days. Historical items remain available below.")}</div>}</section>
        <section><SectionTitle title={text(locale, "最新动态", "Latest updates")} subtitle={text(locale, "按原始发布日期排序；不重复展示上方精选", "By original publication date, excluding featured items above")} href="/signals" link={text(locale, "全部动态", "All updates")} /><ReaderFeed signals={news} locale={locale} compact excludeIds={selected.map(signal => signal.id)} /></section>
        <section><SectionTitle title={text(locale, "研究精选", "Research picks")} subtitle={text(locale, "最新收录中的 3 篇，保留原始发布日期与来源", "Three recent papers, with original dates and sources")} href="/papers" link={text(locale, "全部论文", "All papers")} />{paperPicks.length ? <div className="grid gap-4 lg:grid-cols-3">{paperPicks.map(signal => <ReaderCard key={signal.id} signal={signal} locale={locale} />)}</div> : <p className="rounded-2xl bg-white p-6 text-sm text-slate-500">{text(locale, "暂无已收录论文，请查看来源状态。", "No papers collected yet. Check source status.")}</p>}</section>
        <FinanceRow signals={finance} sources={sources} locale={locale} />
        <Link href={"/pricing" as Route} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5"><div><h2 className="font-semibold text-slate-900">{text(locale, "正在做模型选型？", "Choosing a model?")}</h2><p className="mt-1 text-sm text-slate-500">{text(locale, "价格、计费条件和来源证据，集中在独立价格页。", "Find pricing, billing conditions and evidence on the dedicated page.")}</p></div><span className={`${controlClass} inline-flex items-center gap-2`}>{text(locale, "查看模型价格", "View model pricing")}<ArrowUpRight className="h-4 w-4" /></span></Link>
      </div>}
  </div>;
}
function PageHeading({ title, description }: { title: string; description: string }) { return <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h1><p className="mt-3 max-w-4xl text-sm leading-6 text-slate-500">{description}</p></div>; }
function SectionTitle({ title, subtitle, href, link }: { title: string; subtitle: string; href?: string; link?: string }) { return <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">{title}</h2><p className="mt-1 text-xs leading-6 text-slate-500">{subtitle}</p></div>{href && <Link href={href as Route} className="inline-flex items-center gap-1 text-sm font-medium text-teal-700">{link}<ArrowUpRight className="h-4 w-4" /></Link>}</div>; }