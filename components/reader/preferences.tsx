"use client";

import { useEffect, useRef, useState } from "react";
import { Settings2, X } from "lucide-react";
import { useReader } from "@/components/reader/state";
import { controlClass, primaryClass, downloadFile, parseReaderState, presets, topics, text, type ReaderLocale, type ReaderState } from "@/components/reader/model";

export function ReaderPreferences({ companies, locale }: { companies: string[]; locale: ReaderLocale }) {
  const { state, ready, identified, name, update, notice, setNotice } = useReader();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draftCompanies, setDraftCompanies] = useState<string[]>([]);
  const [draftTopics, setDraftTopics] = useState<string[]>([]);
  const [imported, setImported] = useState<ReaderState | null>(null);
  const [clear, setClear] = useState(false);
  const [message, setMessage] = useState("");
  const toggle = (values: string[], value: string) => values.includes(value) ? values.filter(item => item !== value) : [...values, value];
  function open() { setDraftCompanies(state.companies); setDraftTopics(state.topics); setMessage(""); setImported(null); setClear(false); dialog.current?.showModal(); }
  function save() { update(current => ({ ...current, companies: draftCompanies, topics: draftTopics, onboarded: true })); dialog.current?.close(); setNotice(text(locale, "关注已更新，在“我的关注”中查看匹配动态。", "Preferences saved. See matching updates under Following.")); }
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const closeOutside = (event: MouseEvent) => {
      const rect = element.getBoundingClientRect();
      if (event.target === element && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) element.close();
    };
    element.addEventListener("click", closeOutside);
    return () => element.removeEventListener("click", closeOutside);
  }, []);
  return <>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="text-sm text-slate-500">{!ready ? text(locale, "正在载入个人阅读状态…", "Loading reading preferences…") : identified ? `${name} · ${text(locale, "个人阅读空间", "Personal reading space")}` : text(locale, "本机阅读空间（偏好只保存在当前浏览器）", "Local reading space (preferences stay in this browser)")}</div>
      <button disabled={!ready} className={`${controlClass} inline-flex items-center gap-2`} onClick={open}><Settings2 className="h-4 w-4" />{text(locale, "关注设置", "Follow settings")}{ready && <span className="text-xs text-slate-400">{state.companies.length + state.topics.length}</span>}</button>
    </div>
    {notice && <div role="status" className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"><p>{notice}</p><button aria-label={text(locale, "关闭提示", "Dismiss notice")} onClick={() => setNotice("")} className="rounded p-1"><X className="h-4 w-4" /></button></div>}
    {ready && !state.onboarded && <section className="mb-7 rounded-2xl border border-teal-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{text(locale, "从你关心的工作开始", "Start with what matters to your work")}</h2><p className="mt-1 text-sm text-slate-500">{text(locale, "选择一个阅读方向，即可预设关注主题。之后可以随时调整。", "Choose a focus to set your followed topics. You can change them anytime.")}</p></div><button className="shrink-0 rounded px-2 py-1 text-xs text-slate-500" onClick={() => update(current => ({ ...current, onboarded: true }))}>{text(locale, "先浏览", "Browse first")}</button></div>
      <div className="mt-4 grid gap-3 lg:grid-cols-3">{presets.map(preset => <button key={preset.name} onClick={() => { update(current => ({ ...current, topics: [...new Set([...current.topics, ...preset.tags])], onboarded: true })); setNotice(text(locale, "已为你关注相关主题，点击“我的关注”开始阅读。", "Topics followed. Open Following to start reading.")); }} className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-teal-500 hover:bg-teal-50"><span className="font-medium text-slate-800">{locale === "zh" ? preset.name : preset.en}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{locale === "zh" ? preset.description : preset.tags.join(" · ")}</span></button>)}</div>
    </section>}
    <dialog ref={dialog} aria-labelledby="preferences-title" className="max-h-[85vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-900/40">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4"><h2 id="preferences-title" className="text-xl font-semibold">{text(locale, "设置我的关注", "My follow preferences")}</h2><button aria-label={text(locale, "关闭设置", "Close settings")} onClick={() => dialog.current?.close()} className={controlClass}><X className="h-4 w-4" /></button></div>
      <div className="space-y-6 p-6">
        <p className="text-sm leading-6 text-slate-500">{text(locale, "关注任一公司或主题即可匹配，不会改变同事看到的公共资讯。", "Matching any followed company or topic is enough. These preferences do not change the shared feed.")}</p>
        <fieldset><legend className="mb-3 font-medium">{text(locale, "公司与机构", "Companies")}</legend><div className="flex flex-wrap gap-2">{[...new Set([...companies, ...draftCompanies])].sort().map(company => <label key={company} className={`${controlClass} inline-flex cursor-pointer items-center gap-2`}><input type="checkbox" className="accent-teal-700" checked={draftCompanies.includes(company)} onChange={() => setDraftCompanies(value => toggle(value, company))} />{company}</label>)}</div></fieldset>
        <fieldset><legend className="mb-3 font-medium">{text(locale, "主题", "Topics")}</legend><div className="flex flex-wrap gap-2">{Object.entries(topics).map(([key, label]) => <label key={key} className={`${controlClass} inline-flex cursor-pointer items-center gap-2`}><input type="checkbox" className="accent-teal-700" checked={draftTopics.includes(key)} onChange={() => setDraftTopics(value => toggle(value, key))} />{locale === "zh" ? label : key}</label>)}</div></fieldset>
        <div className="flex flex-wrap gap-2">{presets.map(preset => <button key={preset.name} className={controlClass} onClick={() => setDraftTopics(preset.tags)}>{locale === "zh" ? preset.name : preset.en}</button>)}<button className={controlClass} onClick={() => { setDraftCompanies([]); setDraftTopics([]); }}>{text(locale, "取消全部关注", "Unfollow all")}</button></div>
        <section className="rounded-xl bg-slate-50 p-4 text-xs leading-6 text-slate-600"><h3 className="font-semibold text-slate-800">{text(locale, "个人数据与使用边界", "Personal data and limitations")}</h3><p>{text(locale, "关注、已读、稍后读、简报及备注只存于当前浏览器，不上传服务器，不自动跨设备同步。身份可用时按账号分开；未识别身份时，同一浏览器共用本机空间。清理浏览器会丢失这些记录。", "Follows, read state, saved items, briefings and notes stay in this browser, without server upload or automatic sync. Identified accounts use separate storage; anonymous users share the local space. Clearing browser data removes these records.")}</p><p>{text(locale, "身份识别不等于访问控制；请勿在备注中填写敏感信息，分享前核对内容。", "Identity detection is not access control. Avoid sensitive notes and review before sharing.")}</p>
          <div className="mt-3 flex flex-wrap gap-2"><button className={controlClass} onClick={() => downloadFile(JSON.stringify(state, null, 2), "ai-radar-reading-backup.json", "application/json")}>{text(locale, "导出个人备份", "Export backup")}</button><label className={`${controlClass} cursor-pointer`}>{text(locale, "导入备份", "Import backup")}<input type="file" accept="application/json,.json" className="sr-only" onChange={async event => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; try { if (file.size > 10 * 1024 * 1024) throw new Error("Too large"); setImported(parseReaderState(await file.text())); setMessage(text(locale, "备份已读取，确认后合并关注与收藏；当前备注优先保留。", "Backup read. Confirm to merge preferences and saved items; current notes take precedence.")); } catch { setMessage(text(locale, "备份格式无效或超过 10 MB，未修改现有数据。", "Invalid backup or file exceeds 10 MB. Existing data is unchanged.")); } }} /></label><button className={controlClass} onClick={() => setClear(true)}>{text(locale, "清空个人内容", "Clear personal content")}</button></div>
          {message && <p role="status" className="mt-2">{message}</p>}
          {imported && <div className="mt-2 flex gap-2"><button className={primaryClass} onClick={() => { update(current => ({ ...current, companies: [...new Set([...current.companies, ...imported.companies])], topics: [...new Set([...current.topics, ...imported.topics])], readIds: [...new Set([...current.readIds, ...imported.readIds])], saved: { ...imported.saved, ...current.saved }, brief: { ...imported.brief, ...current.brief } })); setDraftCompanies([...new Set([...state.companies, ...imported.companies])]); setDraftTopics([...new Set([...state.topics, ...imported.topics])]); setImported(null); setMessage(text(locale, "已合并备份。", "Backup merged.")); }}>{text(locale, "确认合并", "Confirm merge")}</button><button className={controlClass} onClick={() => setImported(null)}>{text(locale, "取消", "Cancel")}</button></div>}
          {clear && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3"><p>{text(locale, "将清除本空间的关注、已读、收藏和简报，此操作无法撤销。", "This permanently clears follows, read states, saved items and briefings in this space.")}</p><button className={`${controlClass} mr-2 mt-2`} onClick={() => { update(current => ({ ...current, companies: [], topics: [], readIds: [], saved: {}, brief: {} })); setDraftCompanies([]); setDraftTopics([]); setClear(false); setMessage(text(locale, "已清空当前空间。", "Space cleared.")); }}>{text(locale, "确认清空", "Confirm clear")}</button><button className={controlClass} onClick={() => setClear(false)}>{text(locale, "取消", "Cancel")}</button></div>}
        </section>
      </div>
      <div className="sticky bottom-0 flex justify-end gap-3 border-t border-slate-100 bg-white px-6 py-4"><button className={controlClass} onClick={() => dialog.current?.close()}>{text(locale, "取消", "Cancel")}</button><button className={primaryClass} onClick={save}>{text(locale, "保存关注", "Save preferences")}</button></div>
    </dialog>
  </>;
}
