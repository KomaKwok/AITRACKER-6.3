"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Download, FileText, Trash2 } from "lucide-react";
import { useReader } from "@/components/reader/state";
import { ReaderCard } from "@/components/reader/feed";
import { buildMarkdown, controlClass, primaryClass, dateOf, downloadFile, text, titleOf, type ReaderLocale } from "@/components/reader/model";

export function ReaderBrief({ locale }: { locale: ReaderLocale }) {
  const { state, ready, update, setNotice } = useReader();
  const [tab, setTab] = useState("brief");
  const [heading, setHeading] = useState(text(locale, "AI 动态简报", "AI briefing"));
  const [group, setGroup] = useState<"company" | "topic">("company");
  const [preview, setPreview] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const items = Object.values(state.brief);
  const markdown = buildMarkdown(items, heading, group, locale);
  function move(id: string, direction: number) {
    update(current => {
      const entries = Object.entries(current.brief);
      const from = entries.findIndex(([key]) => key === id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= entries.length) return current;
      [entries[from], entries[to]] = [entries[to], entries[from]];
      return { ...current, brief: Object.fromEntries(entries) };
    });
  }
  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-3xl font-semibold tracking-tight text-slate-900">{text(locale, "把阅读变成一份简报", "Turn reading into a briefing")}</h1><p className="mt-3 text-sm text-slate-500">{text(locale, "选入资讯、补充你的判断，再把带原文引用的材料分享给同事。", "Select updates, add your perspective, then share a source-linked briefing with colleagues.")}</p></div><FileText className="h-9 w-9 text-teal-700" /></div>
    <div className="flex gap-2"><button aria-pressed={tab === "brief"} className={tab === "brief" ? primaryClass : controlClass} onClick={() => setTab("brief")}>{text(locale, "我的简报", "My briefing")} · {items.length}</button><button aria-pressed={tab === "saved"} className={tab === "saved" ? primaryClass : controlClass} onClick={() => setTab("saved")}>{text(locale, "稍后读", "Saved")} · {Object.keys(state.saved).length}</button></div>
    {!ready ? <p role="status" className="p-8 text-slate-500">{text(locale, "正在载入个人内容…", "Loading your content…")}</p> : tab === "saved" ? Object.keys(state.saved).length ? <div className="grid gap-4 lg:grid-cols-3">{Object.values(state.saved).map(signal => <ReaderCard key={signal.id} signal={signal} locale={locale} />)}</div> : <Empty locale={locale} saved /> : <>
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="grid gap-4 md:grid-cols-[1fr_220px]"><label className="text-xs font-medium text-slate-600">{text(locale, "简报标题", "Briefing title")}<input maxLength={120} className={`${controlClass} mt-2 w-full`} value={heading} onChange={event => setHeading(event.target.value)} /></label><label className="text-xs font-medium text-slate-600">{text(locale, "导出分组", "Export grouping")}<select className={`${controlClass} mt-2 w-full`} value={group} onChange={event => setGroup(event.target.value as "company" | "topic")}><option value="company">{text(locale, "按公司", "By company")}</option><option value="topic">{text(locale, "按首个主题", "By first topic")}</option></select></label></div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button disabled={!items.length} className={`${primaryClass} inline-flex items-center gap-2`} onClick={() => { downloadFile(markdown, `ai-brief-${new Date().toISOString().slice(0, 10)}.md`); setNotice(text(locale, "已导出带原文链接的 Markdown 简报。", "Source-linked Markdown exported.")); }}><Download className="h-4 w-4" />{text(locale, "导出 Markdown", "Export Markdown")}</button>
          <button disabled={!items.length} className={`${controlClass} inline-flex items-center gap-2`} onClick={async () => { try { await navigator.clipboard.writeText(markdown); setNotice(text(locale, "简报已复制，可粘贴到文档或聊天。", "Briefing copied. Paste into a document or chat.")); } catch { setPreview(true); setNotice(text(locale, "浏览器未允许复制，请从预览手动复制或直接导出。", "Clipboard unavailable. Copy from preview or export instead.")); } }}><Copy className="h-4 w-4" />{text(locale, "复制分享", "Copy to share")}</button>
          <button disabled={!items.length} aria-expanded={preview} className={controlClass} onClick={() => setPreview(value => !value)}>{text(locale, "预览简报", "Preview briefing")}</button>
          <button disabled={!items.length} className={`${controlClass} ml-auto`} onClick={() => setConfirmClear(true)}>{text(locale, "清空简报", "Clear briefing")}</button>
        </div>
        <p className="mt-3 text-xs leading-6 text-slate-500">{text(locale, "内容保留选入时的快照，不因资讯更新而消失。分组内按下方顺序导出；标题与分组仅在本次页面保留。分享前请核对来源，并确认备注不含敏感信息。", "Selected snapshots remain even when the feed changes. Export respects the order within each group; title and grouping last for this page session. Verify sources and remove sensitive notes before sharing.")}</p>
        {confirmClear && <div role="alert" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{text(locale, "清空后无法撤销，建议先导出。确认清空？", "This cannot be undone. Export first. Clear briefing?")}<div className="mt-2 flex gap-2"><button className={controlClass} onClick={() => { update(current => ({ ...current, brief: {} })); setConfirmClear(false); }}>{text(locale, "确认清空", "Confirm clear")}</button><button className={controlClass} onClick={() => setConfirmClear(false)}>{text(locale, "取消", "Cancel")}</button></div></div>}
      </section>
      {preview && items.length > 0 && <section className="rounded-2xl border border-teal-200 bg-white p-5"><h2 className="mb-3 font-semibold">{text(locale, "Markdown 预览", "Markdown preview")}</h2><textarea aria-label={text(locale, "简报文本", "Briefing text")} readOnly value={markdown} className="h-80 w-full rounded-xl bg-slate-50 p-4 font-mono text-sm leading-6" /></section>}
      {!items.length ? <Empty locale={locale} /> : <div className="space-y-4">{items.map(({ signal, note }, index) => <article key={signal.id} className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3"><span className="rounded-lg bg-teal-50 px-2.5 py-1 text-sm font-semibold text-teal-800">{String(index + 1).padStart(2, "0")}</span><div className="min-w-0 flex-1"><p className="text-xs text-slate-500">{signal.company} · {dateOf(signal.publishedAt, locale)}</p><h2 className="mt-1 break-words font-semibold leading-7">{titleOf(signal, locale)}</h2></div><div className="flex shrink-0 gap-1"><button disabled={index === 0} aria-label={text(locale, "上移条目", "Move item up")} className={controlClass} onClick={() => move(signal.id, -1)}><ArrowUp className="h-4 w-4" /></button><button disabled={index === items.length - 1} aria-label={text(locale, "下移条目", "Move item down")} className={controlClass} onClick={() => move(signal.id, 1)}><ArrowDown className="h-4 w-4" /></button><button aria-label={`${text(locale, "移出简报", "Remove from briefing")}: ${titleOf(signal, locale)}`} className={controlClass} onClick={() => update(current => { const next = { ...current.brief }; delete next[signal.id]; return { ...current, brief: next }; })}><Trash2 className="h-4 w-4" /></button></div></div>
        <p className="mt-3 text-sm leading-6 text-slate-600">{signal.summary}</p><a href={signal.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-teal-700 underline">{text(locale, "原文", "Original")}: {signal.sourceName}</a>
        <label className="mt-4 block text-xs font-medium text-slate-500">{text(locale, "我的备注（选填）", "My note (optional)")}<textarea maxLength={2000} rows={2} value={note} placeholder={text(locale, "这条变化对我们的工作有什么影响？", "What does this change mean for our work?")} className={`${controlClass} mt-2 w-full resize-y leading-6`} onChange={event => { const value = event.target.value; update(current => { const item = current.brief[signal.id]; return item ? { ...current, brief: { ...current.brief, [signal.id]: { ...item, note: value } } } : current; }); }} /></label>
      </article>)}</div>}
    </>}
  </div>;
}
function Empty({ locale, saved = false }: { locale: ReaderLocale; saved?: boolean }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-12 text-center"><FileText className="mx-auto h-8 w-8 text-teal-600" /><h2 className="mt-4 font-semibold">{saved ? text(locale, "把想读的内容先存下来", "Save something for later") : text(locale, "从第一条值得分享的资讯开始", "Start with an update worth sharing")}</h2><p className="mt-2 text-sm text-slate-500">{text(locale, "在动态或论文中点击“稍后读”或“选入简报”，内容就会出现在这里。", "Choose Save or Add to briefing from updates or papers to collect them here.")}</p><a href="/signals" className={`${primaryClass} mt-5 inline-block`}>{text(locale, "去看动态", "Browse updates")}</a></div>;
}
