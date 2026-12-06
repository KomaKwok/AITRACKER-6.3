"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Check, ExternalLink, FilePlus2, Search } from "lucide-react";
import type { Signal, Tag } from "@/lib/types";
import { useReader } from "@/components/reader/state";
import { controlClass, primaryClass, dateOf, follows, reasonFor, safeUrl, text, titleOf, topics, type ReaderLocale } from "@/components/reader/model";

export function SignalActions({ signal, locale }: { signal: Signal; locale: ReaderLocale }) {
  const { state, update, ready, setNotice } = useReader();
  const read = state.readIds.includes(signal.id);
  const saved = Object.hasOwn(state.saved, signal.id);
  const selected = Object.hasOwn(state.brief, signal.id);
  const label = titleOf(signal, locale);
  function toggleSaved() {
    update(current => {
      const next = { ...current.saved };
      if (Object.hasOwn(next, signal.id)) delete next[signal.id]; else next[signal.id] = signal;
      return { ...current, saved: next };
    });
    setNotice(saved ? text(locale, "已移出稍后读。", "Removed from saved items.") : text(locale, "已保存到稍后读。", "Saved for later."));
  }
  function toggleBrief() {
    update(current => {
      const next = { ...current.brief };
      if (Object.hasOwn(next, signal.id)) delete next[signal.id]; else next[signal.id] = { signal, note: "" };
      return { ...current, brief: next };
    });
    setNotice(selected ? text(locale, "已移出简报。", "Removed from briefing.") : text(locale, "已加入我的简报，可添加备注并导出。", "Added to your briefing. Add notes and export when ready."));
  }
  return <div className="mt-4 flex flex-wrap items-center gap-2">
    <button disabled={!ready} aria-pressed={saved} aria-label={`${text(locale, "稍后读", "Save for later")}: ${label}`} className={`${controlClass} inline-flex items-center gap-1.5 ${saved ? "border-teal-300 bg-teal-50 text-teal-800" : ""}`} onClick={toggleSaved}><Bookmark className="h-3.5 w-3.5" />{saved ? text(locale, "已保存", "Saved") : text(locale, "稍后读", "Save")}</button>
    <button disabled={!ready} aria-pressed={selected} aria-label={`${text(locale, "选入简报", "Add to briefing")}: ${label}`} className={`${controlClass} inline-flex items-center gap-1.5 ${selected ? "border-teal-300 bg-teal-50 text-teal-800" : ""}`} onClick={toggleBrief}><FilePlus2 className="h-3.5 w-3.5" />{selected ? text(locale, "已选入简报", "In briefing") : text(locale, "选入简报", "Add to briefing")}</button>
    <button disabled={!ready} aria-pressed={read} aria-label={`${text(locale, "切换已读状态", "Toggle read state")}: ${label}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-xs text-slate-500 hover:text-teal-700 disabled:opacity-40" onClick={() => update(current => ({ ...current, readIds: current.readIds.includes(signal.id) ? current.readIds.filter(id => id !== signal.id) : [...current.readIds, signal.id] }))}><Check className="h-3.5 w-3.5" />{read ? text(locale, "已读", "Read") : text(locale, "标记已读", "Mark read")}</button>
  </div>;
}
export function ReaderCard({ signal, locale, featured = false }: { signal: Signal; locale: ReaderLocale; featured?: boolean }) {
  const { state, update, ready } = useReader();
  const url = safeUrl(signal.url);
  const read = state.readIds.includes(signal.id);
  const category: Record<string, string> = { Feature: "能力更新", Model: "模型发布", Platform: "平台更新", Deprecation: "下线提醒", Pricing: "价格变动", Paper: "论文", Benchmark: "评测基准", Dataset: "数据集" };
  const markRead = () => update(current => ({ ...current, readIds: current.readIds.includes(signal.id) ? current.readIds : [...current.readIds, signal.id] }));
  return <article className={`min-w-0 rounded-2xl border bg-white p-5 transition hover:border-teal-200 hover:shadow-sm ${featured ? "border-teal-100" : "border-slate-200"}`}>
    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <span className="font-semibold text-teal-800">{signal.company}</span><span>·</span>
      <span>{locale === "zh" ? category[signal.category] ?? signal.category : signal.category}</span>
      <time dateTime={signal.publishedAt}>{dateOf(signal.publishedAt, locale)}</time>
      {ready && !read && <span className="rounded bg-teal-50 px-1.5 py-0.5 text-teal-700">{text(locale, "未读", "Unread")}</span>}
    </div>
    <h3 className={`${featured ? "text-lg" : "text-base"} break-words font-semibold leading-7 text-slate-900`}>
      {url ? <a href={url} target="_blank" rel="noreferrer" onClick={markRead} className="hover:text-teal-700">{titleOf(signal, locale)}<ExternalLink className="ml-1.5 inline h-3.5 w-3.5 text-slate-400" /></a> : titleOf(signal, locale)}
    </h3>
    <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{signal.summary}</p>
    {(featured || signal.category === "Benchmark" || signal.category === "Dataset") && <div className="mt-4 rounded-xl bg-teal-50/70 p-3 text-xs leading-6 text-teal-900"><span className="font-semibold">{text(locale, "阅读建议 · ", "Reading suggestion · ")}</span>{reasonFor(signal, locale)}</div>}
    <details className="mt-3 text-xs text-slate-500">
      <summary className="w-fit cursor-pointer rounded py-1 hover:text-teal-700">{text(locale, "摘要、来源与依据", "Summary and source details")}</summary>
      <div className="mt-2 space-y-2 rounded-xl bg-slate-50 p-3 leading-6">
        <p>{signal.summary}</p><p>{text(locale, "来源", "Source")}: {signal.sourceName} · {signal.sourceType === "Official" ? text(locale, "官方来源", "Official source") : text(locale, "研究来源", "Research source")}</p>
        <p>{text(locale, "收录日期", "Collected")}: {dateOf(signal.firstSeenAt ?? signal.fetchedAt, locale)}</p>
        <p>{signal.tags.map(tag => locale === "zh" ? topics[tag] ?? tag : tag).join(" · ")}</p>
        <p>{text(locale, "摘要与阅读建议仅辅助筛选，不代表已验证的业务结论；请以原文为准。", "Summaries and suggestions aid discovery, not verified business conclusions. Check the original source.")}</p>
        {signal.rawContentSnippet && <blockquote className="max-h-36 overflow-auto break-words border-l-2 border-slate-300 pl-3">{signal.rawContentSnippet}</blockquote>}
        {url && <a className="inline-block font-medium text-teal-700 underline" href={url} target="_blank" rel="noreferrer" onClick={markRead}>{text(locale, "查看原文", "Read original")}</a>}
      </div>
    </details>
    <SignalActions signal={signal} locale={locale} />
  </article>;
}

type FeedProps = { signals: Signal[]; locale: ReaderLocale; compact?: boolean; papers?: boolean; excludeIds?: string[]; initial?: Record<string, string> };
export function ReaderFeed({ signals, locale, compact = false, papers = false, excludeIds = [], initial = {} }: FeedProps) {
  const { state, update, ready } = useReader();
  const [query, setQuery] = useState(initial.q ?? "");
  const [company, setCompany] = useState(initial.company ?? "All");
  const [tag, setTag] = useState(initial.tag ?? "All");
  const [region, setRegion] = useState(initial.region ?? "All");
  const [time, setTime] = useState(initial.timeRange ?? "All");
  const [sort, setSort] = useState(initial.sort === "score" ? "score" : "newest");
  const [tab, setTab] = useState("all");
  const [paperSource, setPaperSource] = useState("All");
  const [limit, setLimit] = useState(compact ? 6 : 18);
  const companies = useMemo(() => [...new Set(signals.map(s => s.company))].sort(), [signals]);
  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return signals.filter(signal => {
      if (excludeIds.includes(signal.id) || (company !== "All" && signal.company !== company)) return false;
      if (tag !== "All" && !signal.tags.includes(tag as Tag)) return false;
      if (region !== "All" && region !== signal.region) return false;
      if (paperSource !== "All" && signal.sourceId !== paperSource) return false;
      if (tab === "following" && !follows(signal, state)) return false;
      if (tab === "unread" && state.readIds.includes(signal.id)) return false;
      if (tab === "saved" && !Object.hasOwn(state.saved, signal.id)) return false;
      if (time !== "All") {
        const days = time === "24h" ? 1 : time === "7d" ? 7 : 30;
        const age = Date.now() - Date.parse(signal.publishedAt);
        if (!Number.isFinite(age) || age < 0 || age > days * 86400000) return false;
      }
      return !search || [signal.title, signal.titleZh, signal.summary, signal.company, signal.product, ...signal.tags].filter(Boolean).join(" ").toLocaleLowerCase().includes(search);
    }).sort((a, b) => {
      if (sort === "score" && !papers) return b.signalScore - a.signalScore;
      if (sort === "source" && papers && paperSource === "huggingface-daily-papers") return (a.sourceRank ?? 999) - (b.sourceRank ?? 999);
      return (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0);
    });
  }, [signals, query, company, tag, region, time, sort, tab, state, paperSource, excludeIds, papers]);
  const visible = filtered.slice(0, limit);
  const setFilter = (setter: (value: string) => void, value: string) => { setter(value); setLimit(compact ? 6 : 18); };
  function reset() { setQuery(""); setCompany("All"); setTag("All"); setRegion("All"); setTime("All"); setTab("all"); setPaperSource("All"); setSort("newest"); setLimit(compact ? 6 : 18); }
  return <div className="space-y-4">
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap gap-2" aria-label={text(locale, "阅读范围", "Reading scope")}>
        {[["all", "全部", "All"], ["following", "我的关注", "Following"], ["unread", "未读", "Unread"], ["saved", "稍后读", "Saved"]].map(([key, zh, en]) => <button key={key} disabled={!ready && key !== "all"} aria-pressed={tab === key} className={tab === key ? primaryClass : controlClass} onClick={() => setFilter(setTab, key)}>{text(locale, zh, en)}</button>)}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="relative sm:col-span-2"><span className="sr-only">{text(locale, "搜索动态", "Search updates")}</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" /><input type="search" value={query} onChange={e => setFilter(setQuery, e.target.value)} placeholder={text(locale, "搜索模型、公司、主题或关键词", "Search models, companies or keywords")} className={`${controlClass} w-full pl-9`} /></label>
        <select aria-label={text(locale, "公司筛选", "Company filter")} className={controlClass} value={company} onChange={e => setFilter(setCompany, e.target.value)}><option value="All">{text(locale, "全部公司 / 机构", "All companies")}</option>{companies.map(item => <option key={item}>{item}</option>)}</select>
        <select aria-label={text(locale, "主题筛选", "Topic filter")} className={controlClass} value={tag} onChange={e => setFilter(setTag, e.target.value)}><option value="All">{text(locale, "全部主题", "All topics")}</option>{Object.entries(topics).map(([key, label]) => <option key={key} value={key}>{locale === "zh" ? label : key}</option>)}</select>
        {!compact && <>
          <select aria-label={text(locale, "时间筛选", "Date filter")} className={controlClass} value={time} onChange={e => setFilter(setTime, e.target.value)}><option value="All">{text(locale, "全部时间", "All dates")}</option><option value="24h">24h</option><option value="7d">7 {text(locale, "天", "days")}</option><option value="30d">30 {text(locale, "天", "days")}</option></select>
          <select aria-label={text(locale, "地区筛选", "Region filter")} className={controlClass} value={region} onChange={e => setFilter(setRegion, e.target.value)}><option value="All">{text(locale, "全部地区", "All regions")}</option><option value="China">{text(locale, "中国", "China")}</option><option value="Global">{text(locale, "全球", "Global")}</option></select>
          {papers && <select aria-label={text(locale, "论文来源", "Paper source")} className={controlClass} value={paperSource} onChange={e => { setFilter(setPaperSource, e.target.value); setSort("newest"); }}><option value="All">{text(locale, "全部研究来源", "All research sources")}</option><option value="huggingface-daily-papers">Hugging Face · {text(locale, "社区热门", "Trending")}</option><option value="arxiv-ai-papers">arXiv · {text(locale, "最新发布", "Recent")}</option></select>}
          <select aria-label={text(locale, "排序", "Sort")} className={controlClass} value={sort} onChange={e => setFilter(setSort, e.target.value)}><option value="newest">{text(locale, "按发布日期", "By publication date")}</option>{!papers && <option value="score">{text(locale, "按系统相关性", "By relevance")}</option>}{papers && paperSource === "huggingface-daily-papers" && <option value="source">{text(locale, "按来源内顺序", "Source ordering")}</option>}</select>
        </>}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span role="status">{filtered.length} {text(locale, "条结果", "results")}</span><div className="flex gap-4"><button className="rounded py-1 hover:text-teal-700" onClick={reset}>{text(locale, "重置筛选", "Reset filters")}</button><button disabled={!ready || !visible.length} className="rounded py-1 hover:text-teal-700 disabled:opacity-40" onClick={() => update(current => ({ ...current, readIds: [...new Set([...current.readIds, ...visible.map(s => s.id)])] }))}>{text(locale, "当前显示标为已读", "Mark visible as read")}</button></div></div>
    </div>
    {visible.length ? <div className={papers ? "grid gap-4 lg:grid-cols-3" : "space-y-3"}>{visible.map(signal => <ReaderCard key={signal.id} signal={signal} locale={locale} />)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-10 text-center"><h3 className="font-semibold text-slate-800">{text(locale, "这里暂时没有内容", "No matching items")}</h3><p className="mt-2 text-sm text-slate-500">{tab === "following" && !state.companies.length && !state.topics.length ? text(locale, "先点击顶部关注设置，选择公司或主题。", "Choose companies or topics in Follow settings above.") : text(locale, "试着调整筛选条件；内容不足时不会用虚构资讯填充。", "Try adjusting filters. We do not fill empty feeds with invented updates.")}</p><button className={`${controlClass} mt-4`} onClick={reset}>{text(locale, "查看全部", "Show all")}</button></div>}
    {filtered.length > limit && (compact ? <Link href="/signals" className={`${controlClass} inline-block`}>{text(locale, "前往全部动态", "Browse all updates")}</Link> : <button className={controlClass} onClick={() => setLimit(value => value + 18)}>{text(locale, "加载下一批", "Load next batch")} ({filtered.length - limit})</button>)}
  </div>;
}