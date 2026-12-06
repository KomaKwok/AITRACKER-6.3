"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { ArrowUpRight, Database, FlaskConical, Search } from "lucide-react";
import type { Signal, Source } from "@/lib/types";
import { ReaderCard } from "@/components/reader/feed";
import { useReader } from "@/components/reader/state";
import { controlClass, primaryClass, dateOf, follows, text, type ReaderLocale } from "@/components/reader/model";

type Kind = "All" | "Benchmark" | "Dataset";
type Origin = "All" | "hf-finance-papers" | "hf-finance-datasets";

export function financeStats(signals: Signal[], now = Date.now()) {
  const withinDays = (signal: Signal, days: number) => {
    const age = now - Date.parse(signal.publishedAt);
    return Number.isFinite(age) && age >= 0 && age <= days * 86400000;
  };
  return {
    total: signals.length,
    benchmarks: signals.filter(signal => signal.category === "Benchmark").length,
    datasets: signals.filter(signal => signal.category === "Dataset").length,
    last7d: signals.filter(signal => withinDays(signal, 7)).length,
    last30d: signals.filter(signal => withinDays(signal, 30)).length
  };
}

export function FinanceRow({ signals, sources, locale }: { signals: Signal[]; sources: Source[]; locale: ReaderLocale }) {
  const sorted = [...signals].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const stats = financeStats(sorted);
  const latestBenchmark = sorted.find(signal => signal.category === "Benchmark");
  const latestDataset = sorted.find(signal => signal.category === "Dataset");
  const picks = [latestBenchmark, latestDataset, ...sorted].filter((signal): signal is Signal => Boolean(signal))
    .filter((signal, index, list) => list.findIndex(candidate => candidate.id === signal.id) === index)
    .slice(0, 3);
  const financeSources = sources.filter(source => source.track === "finance" || source.id.startsWith("hf-finance-"));
  const healthy = financeSources.filter(source => source.lastFetchStatus === "success").length;
  return <section>
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{text(locale, "金融数据与 Benchmark 发布", "Finance data & benchmark releases")}</h2>
        <p className="mt-1 text-xs leading-6 text-slate-500">{text(locale, "近 180 天内公开发布的金融领域数据集与评测基准，来自 Hugging Face 论文检索与数据集 Hub；按发布日期排序，不代表质量评审。", "Finance datasets and benchmarks published in the last 180 days, from Hugging Face paper search and the dataset hub. Sorted by release date, not a quality review.")}</p>
      </div>
      <Link href={"/finance" as Route} className="inline-flex items-center gap-1 text-sm font-medium text-teal-700">{text(locale, "全部金融数据", "All finance releases")}<ArrowUpRight className="h-4 w-4" /></Link>
    </div>
    <div className="grid gap-4 lg:grid-cols-4">
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <div className="flex items-center justify-between text-xs text-slate-500"><span>{text(locale, "近 30 天新发布", "New in 30 days")}</span><FlaskConical className="h-4 w-4 text-teal-700" /></div>
        <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">{stats.last30d}</p>
        <dl className="mt-4 space-y-1.5 text-xs text-slate-600">
          <div className="flex justify-between"><dt>{text(locale, "评测基准", "Benchmarks")}</dt><dd className="font-medium text-slate-900">{stats.benchmarks}</dd></div>
          <div className="flex justify-between"><dt>{text(locale, "数据集", "Datasets")}</dt><dd className="font-medium text-slate-900">{stats.datasets}</dd></div>
          <div className="flex justify-between"><dt>{text(locale, "近 7 天", "Last 7 days")}</dt><dd className="font-medium text-slate-900">{stats.last7d}</dd></div>
          <div className="flex justify-between"><dt>{text(locale, "来源正常", "Sources OK")}</dt><dd className="font-medium text-slate-900">{healthy} / {financeSources.length}</dd></div>
        </dl>
        <p className="mt-4 text-xs leading-5 text-slate-400">{text(locale, "最新一条", "Latest")}: {dateOf(sorted[0]?.publishedAt ?? null, locale)}</p>
      </div>
      {picks.length ? picks.map(signal => <ReaderCard key={signal.id} signal={signal} locale={locale} />) : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500 lg:col-span-3">{text(locale, "尚未收录金融数据集或 benchmark，点击“更新资讯”抓取，或查看来源状态。", "No finance datasets or benchmarks collected yet. Use Update feed, or check source status.")}</div>}
    </div>
  </section>;
}

export function FinanceFeed({ signals, sources, locale }: { signals: Signal[]; sources: Source[]; locale: ReaderLocale }) {
  const { state, update, ready } = useReader();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind>("All");
  const [origin, setOrigin] = useState<Origin>("All");
  const [time, setTime] = useState("All");
  const [tab, setTab] = useState("all");
  const [limit, setLimit] = useState(18);
  const stats = useMemo(() => financeStats(signals), [signals]);
  const financeSources = sources.filter(source => source.track === "finance" || source.id.startsWith("hf-finance-"));
  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return signals.filter(signal => {
      if (kind !== "All" && signal.category !== kind) return false;
      if (origin !== "All" && signal.sourceId !== origin) return false;
      if (tab === "following" && !follows(signal, state)) return false;
      if (tab === "unread" && state.readIds.includes(signal.id)) return false;
      if (tab === "saved" && !Object.hasOwn(state.saved, signal.id)) return false;
      if (time !== "All") {
        const days = time === "7d" ? 7 : time === "30d" ? 30 : 90;
        const age = Date.now() - Date.parse(signal.publishedAt);
        if (!Number.isFinite(age) || age < 0 || age > days * 86400000) return false;
      }
      return !search || [signal.title, signal.titleZh, signal.summary, signal.company, signal.product, ...signal.tags].filter(Boolean).join(" ").toLocaleLowerCase().includes(search);
    }).sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0));
  }, [signals, query, kind, origin, tab, time, state]);
  const visible = filtered.slice(0, limit);
  const setFilter = <T,>(setter: (value: T) => void, value: T) => { setter(value); setLimit(18); };
  function reset() { setQuery(""); setKind("All"); setOrigin("All"); setTime("All"); setTab("all"); setLimit(18); }
  return <div className="space-y-6">
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[
        { icon: FlaskConical, label: text(locale, "评测基准", "Benchmarks"), value: stats.benchmarks, hint: text(locale, "含 benchmark、leaderboard 或评测方法的发布", "Releases describing a benchmark, leaderboard or eval protocol") },
        { icon: Database, label: text(locale, "数据集", "Datasets"), value: stats.datasets, hint: text(locale, "可用于训练或评测的金融数据集", "Finance datasets usable for training or evaluation") },
        { icon: Search, label: text(locale, "近 30 天", "Last 30 days"), value: stats.last30d, hint: text(locale, "按原始发布日期统计", "Counted by original publication date") },
        { icon: ArrowUpRight, label: text(locale, "来源状态", "Source status"), value: `${financeSources.filter(source => source.lastFetchStatus === "success").length} / ${financeSources.length}`, hint: text(locale, "最近一次抓取成功的金融来源", "Finance sources with a successful last fetch") }
      ].map(item => <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between gap-2 text-xs text-slate-500"><span>{item.label}</span><item.icon className="h-4 w-4 text-teal-700" /></div><p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{item.value}</p><p className="mt-2 text-xs leading-5 text-slate-400">{item.hint}</p></div>)}
    </div>
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap gap-2" aria-label={text(locale, "阅读范围", "Reading scope")}>
        {[["all", "全部", "All"], ["following", "我的关注", "Following"], ["unread", "未读", "Unread"], ["saved", "稍后读", "Saved"]].map(([key, zh, en]) => <button key={key} disabled={!ready && key !== "all"} aria-pressed={tab === key} className={tab === key ? primaryClass : controlClass} onClick={() => setFilter(setTab, key)}>{text(locale, zh, en)}</button>)}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="relative sm:col-span-2"><span className="sr-only">{text(locale, "搜索金融数据", "Search finance releases")}</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" /><input type="search" value={query} onChange={e => setFilter(setQuery, e.target.value)} placeholder={text(locale, "搜索数据集、benchmark、市场或任务关键词", "Search datasets, benchmarks, markets or tasks")} className={`${controlClass} w-full pl-9`} /></label>
        <select aria-label={text(locale, "类型筛选", "Type filter")} className={controlClass} value={kind} onChange={e => setFilter(setKind, e.target.value as Kind)}><option value="All">{text(locale, "全部类型", "All types")}</option><option value="Benchmark">{text(locale, "评测基准", "Benchmark")}</option><option value="Dataset">{text(locale, "数据集", "Dataset")}</option></select>
        <select aria-label={text(locale, "来源筛选", "Source filter")} className={controlClass} value={origin} onChange={e => setFilter(setOrigin, e.target.value as Origin)}><option value="All">{text(locale, "全部来源", "All sources")}</option><option value="hf-finance-papers">{text(locale, "论文发布", "Paper releases")}</option><option value="hf-finance-datasets">{text(locale, "数据集 Hub", "Dataset hub")}</option></select>
        <select aria-label={text(locale, "时间筛选", "Date filter")} className={controlClass} value={time} onChange={e => setFilter(setTime, e.target.value)}><option value="All">{text(locale, "全部时间", "All dates")}</option><option value="7d">7 {text(locale, "天", "days")}</option><option value="30d">30 {text(locale, "天", "days")}</option><option value="90d">90 {text(locale, "天", "days")}</option></select>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span role="status">{filtered.length} {text(locale, "条结果", "results")}</span><div className="flex gap-4"><button className="rounded py-1 hover:text-teal-700" onClick={reset}>{text(locale, "重置筛选", "Reset filters")}</button><button disabled={!ready || !visible.length} className="rounded py-1 hover:text-teal-700 disabled:opacity-40" onClick={() => update(current => ({ ...current, readIds: [...new Set([...current.readIds, ...visible.map(s => s.id)])] }))}>{text(locale, "当前显示标为已读", "Mark visible as read")}</button></div></div>
    </div>
    {visible.length ? <div className="grid gap-4 lg:grid-cols-3">{visible.map(signal => <ReaderCard key={signal.id} signal={signal} locale={locale} />)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-10 text-center"><h3 className="font-semibold text-slate-800">{text(locale, "这里暂时没有内容", "No matching items")}</h3><p className="mt-2 text-sm text-slate-500">{text(locale, "试着调整筛选条件，或点击顶部“更新资讯”重新抓取金融来源。", "Try adjusting filters, or use Update feed to refresh finance sources.")}</p><button className={`${controlClass} mt-4`} onClick={reset}>{text(locale, "查看全部", "Show all")}</button></div>}
    {filtered.length > limit && <button className={controlClass} onClick={() => setLimit(value => value + 18)}>{text(locale, "加载下一批", "Load next batch")} ({filtered.length - limit})</button>}
    <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs leading-6 text-slate-600">
      <h3 className="font-semibold text-slate-800">{text(locale, "跟踪方法", "How this is tracked")}</h3>
      <p className="mt-2">{text(locale, "论文线：每 12 小时查询 Hugging Face 论文检索（financial benchmark / finance dataset / financial LLM evaluation / financial reasoning benchmark 四组关键词），仅保留同时命中金融词与数据集/基准词、且 180 天内发布的论文；标题或摘要含 benchmark、leaderboard、evaluation 归为“评测基准”，其余归为“数据集”。", "Papers: every 12 hours, Hugging Face paper search is queried with four keyword sets (financial benchmark, finance dataset, financial LLM evaluation, financial reasoning benchmark). Only papers matching both finance and dataset/benchmark terms and published within 180 days are kept. Titles or abstracts mentioning benchmark, leaderboard or evaluation are labelled Benchmark; the rest Dataset.")}</p>
      <p className="mt-2">{text(locale, "数据集线：同频查询 Hugging Face 数据集 Hub 最新创建与趋势榜，过滤营销、付费模板与无描述的空仓库，要求至少 2 个 like、100 次下载或带数据卡且有完整描述。每条记录保留许可证、任务、语言与下载量，供判断可用性。", "Datasets: the Hugging Face dataset hub is queried on the same schedule (newest and trending). Marketing, paid templates and empty repos are filtered; items need 2+ likes, 100+ downloads, or a data card with a full description. License, tasks, language and download counts are kept for usability checks.")}</p>
      <p className="mt-2">{text(locale, "该轨道不参与首页 AI 简报与“值得关注”排序，避免与产品动态混排；摘要仅辅助筛选，许可证与数据质量请以原页面为准。", "This track is excluded from the homepage AI brief and Worth-a-look ranking so it does not blend with product updates. Summaries aid discovery only; verify license and data quality on the original page.")}</p>
    </section>
  </div>;
}
