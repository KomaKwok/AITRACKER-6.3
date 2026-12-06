import Link from "next/link";
import { Suspense } from "react";
import { Radar } from "lucide-react";
import { ReaderNavigation } from "@/components/reader/navigation";
import { LanguageToggle } from "@/components/language-toggle";
import { RefreshButton } from "@/components/refresh-button";
import { Locale } from "@/lib/i18n";

export function AppShell({
  children,
  locale,
  labels
}: {
  children: React.ReactNode;
  locale: Locale;
  labels: {
    title: string;
    subtitle: string;
    dashboard: string;
    signals: string;
    sources: string;
    method: string;
    zh: string;
    en: string;
    refresh: { button: string; loading: string; done: string; failed: string; waiting: string };
  };
}) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1680px] flex-col px-4 py-4 sm:px-6 lg:px-10">
      <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white">
            <Radar className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-semibold tracking-tight">{labels.title}</div>
            <div className="text-sm text-slate-600">{locale === "zh" ? "你的 AI 动态阅读与简报工作台" : "Your AI reading and briefing workspace"}</div>
          </div>
        </div>
        <div className="flex flex-col gap-3 xl:items-end">
          <div className="flex items-center gap-3">
            <RefreshButton
              labels={{ ...labels.refresh, button: locale === "zh" ? "更新资讯" : "Update feed" }}
              showMessage={false}
              align="start"
            />
            <LanguageToggle locale={locale} labels={{ zh: labels.zh, en: labels.en }} />
          </div>
          <Suspense fallback={<div className="h-10" />}><ReaderNavigation locale={locale} /></Suspense>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-8 border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        <div className="mb-4 flex justify-center gap-6"><Link href="/sources" className="hover:text-teal-700">{locale === "zh" ? "来源状态" : "Source status"}</Link><Link href="/method" className="hover:text-teal-700">{labels.method}</Link></div>
        <p>由 <a href="https://with.woa.com/" style={{ color: "#8A2BE2" }} target="_blank" rel="noreferrer">With</a> 通过自然语言生成</p>
      </footer>
    </div>
  );
}