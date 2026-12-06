import { PriceBoard } from "@/components/price-board";
import { getPricingEntries } from "@/lib/data/pricing-evidence";
import { getDictionary } from "@/lib/i18n";
import { getDashboardData } from "@/lib/radar/repository";
import { ReaderWorkspace } from "@/components/reader/workspace";
import type { ReaderView } from "@/components/reader/model";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ locale }, data, params] = await Promise.all([getDictionary(), getDashboardData(), searchParams]);
  const view: ReaderView = params.view === "papers" || params.view === "pricing" || params.view === "brief" || params.view === "finance" ? params.view : "today";
  const priceEntries = view === "pricing" ? await getPricingEntries() : [];
  return <ReaderWorkspace key={view} signals={data.signals} sources={data.sources} lastUpdatedAt={data.lastUpdatedAt} locale={locale} view={view} pricing={view === "pricing" ? <PriceBoard entries={priceEntries} locale={locale} /> : undefined} />;
}