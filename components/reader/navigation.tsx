"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname, useSearchParams } from "next/navigation";
import { useReader } from "@/components/reader/state";
import { text, type ReaderLocale } from "@/components/reader/model";

export function ReaderNavigation({ locale }: { locale: ReaderLocale }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const { state, ready } = useReader();
  const active = pathname === "/" && params.get("view") ? `/${params.get("view")}` : pathname;
  const links = [["/", "今日", "Today"], ["/signals", "动态", "Updates"], ["/papers", "论文", "Papers"], ["/finance", "金融数据", "Finance data"], ["/pricing", "价格", "Pricing"], ["/brief", "我的简报", "My briefing"]];
  return <nav aria-label={text(locale, "主导航", "Main navigation")} className="flex flex-wrap gap-1.5">{links.map(([href, zh, en]) => <Link key={href} href={href as Route} aria-current={active === href ? "page" : undefined} className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${active === href ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{text(locale, zh, en)}{href === "/brief" && ready && Object.keys(state.brief).length > 0 && <span className="ml-2 rounded-md bg-teal-100 px-1.5 py-0.5 text-xs text-teal-800">{Object.keys(state.brief).length}</span>}</Link>)}</nav>;
}
