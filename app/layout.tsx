import type { Metadata } from "next";
import { RefreshController } from "@/components/refresh-controller";
import { AppShell } from "@/components/app-shell";
import { getDictionary } from "@/lib/i18n";
import { ReaderProvider } from "@/components/reader/state";
import "./globals.css";

export const metadata: Metadata = {
  title: "AITracker",
  description: "面向内部同事的 AI 动态、研究论文、模型价格与个人简报工作台。"
};

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { locale, t } = await getDictionary();

  return (
    <html lang={locale}>
      <body className="antialiased">
        <ReaderProvider locale={locale}>
        <RefreshController locale={locale}>
        <AppShell
          locale={locale}
          labels={{
            title: t.app.title,
            subtitle: t.app.subtitle,
            dashboard: t.nav.dashboard,
            signals: t.nav.signals,
            sources: t.nav.sources,
            method: t.nav.method,
            zh: t.app.switchToZh,
            en: t.app.switchToEn,
            refresh: t.refresh
          }}
        >
          {children}
        </AppShell>
        </RefreshController>
        </ReaderProvider>
      </body>
    </html>
  );
}