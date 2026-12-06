import { getDictionary } from "@/lib/i18n";
import { getDashboardData } from "@/lib/radar/repository";
import { ReaderWorkspace } from "@/components/reader/workspace";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function SignalsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ locale }, data, params] = await Promise.all([getDictionary(), getDashboardData(), searchParams]);
  const initial = Object.fromEntries(Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  return <ReaderWorkspace key={JSON.stringify(initial)} signals={data.signals} sources={data.sources} lastUpdatedAt={data.lastUpdatedAt} locale={locale} view={initial.sourceType === "Research" ? "papers" : "signals"} initial={initial} />;
}