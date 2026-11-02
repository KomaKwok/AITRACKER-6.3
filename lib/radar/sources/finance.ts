import { RawFetchedItem, fetchText, inferTags, parseDateGuess, stripHtml } from "@/lib/radar/adapter-utils";
import { SignalCategory, Source, Tag } from "@/lib/types";

export const FINANCE_PAPER_LIMIT = 12;
export const FINANCE_DATASET_LIMIT = 12;
export const FINANCE_MAX_AGE_DAYS = 180;

const FINANCE_TERMS =
  /financ|fintech|trading|stock|equit(?:y|ies)|bank|credit|insurance|accounting|audit|earnings|sec filing|10-k|edgar|portfolio|\bquant|asset|loan|fraud|market|invest|econom|ledger|bond|crypto|金融|财务|证券|股票|银行|保险|财报|信贷|审计|投资/i;
const RELEASE_TERMS = /benchmark|dataset|data set|corpus|evaluation|eval\b|leaderboard|test set|suite|数据集|基准|评测/i;
const BENCHMARK_TERMS = /benchmark|leaderboard|evaluat|\beval\b|test suite|test set|基准|评测/i;
const STRICT_BENCHMARK_TERMS = /benchmark|leaderboard|基准|评测/i;
const NOISE_TERMS =
  /download now|download the|one-time fee|lifetime ownership|paywall|subscription|\$\d+(?:\.\d+)?|buy now|purchase|coupon|discount|affiliate|spreadsheet|template|tmp-|test-|_private\b|-private\b|playground|^\s*$/i;

export interface HuggingFacePaperSearchEntry {
  title?: string;
  summary?: string;
  publishedAt?: string;
  paper?: {
    id?: string;
    title?: string;
    summary?: string;
    ai_summary?: string;
    ai_keywords?: string[];
    publishedAt?: string;
    upvotes?: number;
    githubRepo?: string;
  };
}

export interface HuggingFaceDatasetEntry {
  id?: string;
  author?: string;
  description?: string;
  tags?: string[];
  likes?: number;
  downloads?: number;
  createdAt?: string;
  lastModified?: string;
  private?: boolean;
  disabled?: boolean;
  gated?: boolean | string;
  cardData?: { tags?: string[]; task_categories?: string[]; license?: string | string[]; language?: string | string[] };
}

function isRecent(publishedAt: string, maxAgeDays = FINANCE_MAX_AGE_DAYS) {
  const timestamp = Date.parse(publishedAt);
  return Number.isFinite(timestamp) && Date.now() - timestamp <= maxAgeDays * 24 * 60 * 60 * 1000;
}

function classify(title: string, body: string): SignalCategory {
  return BENCHMARK_TERMS.test(title) || STRICT_BENCHMARK_TERMS.test(body) ? "Benchmark" : "Dataset";
}

function financeTags(title: string, snippet: string, extras: Tag[] = []) {
  const tags = new Set<Tag>(["Finance", ...extras]);
  for (const tag of inferTags(title, snippet)) tags.add(tag);
  return [...tags].slice(0, 4);
}

export function parseFinancePaperSearch(entries: HuggingFacePaperSearchEntry[], source: Source): RawFetchedItem[] {
  const items = entries
    .map((entry) => {
      const paper = entry.paper ?? {};
      const id = paper.id?.trim().replace(/v\d+$/i, "");
      const title = (paper.title ?? entry.title ?? "").replace(/\s+/g, " ").trim();
      const summary = (paper.ai_summary || paper.summary || entry.summary || "").replace(/\s+/g, " ").trim();
      const publishedAt = parseDateGuess(paper.publishedAt ?? entry.publishedAt ?? "");
      if (!id || !title || !summary || !publishedAt) return null;

      const haystack = `${title} ${summary}`;
      if (!FINANCE_TERMS.test(haystack) || !RELEASE_TERMS.test(haystack) || !isRecent(publishedAt)) return null;

      const keywords = (paper.ai_keywords ?? []).slice(0, 8).join(", ");
      const snippet = [summary, keywords ? `Keywords: ${keywords}` : "", paper.githubRepo ? `Code: ${paper.githubRepo}` : ""]
        .filter(Boolean)
        .join(" ")
        .slice(0, 1800);

      return {
        title,
        url: `https://huggingface.co/papers/${id}`,
        externalId: `fin-paper:${id}`,
        company: "Research Community",
        product: source.product,
        publishedAt,
        snippet,
        category: classify(title, summary),
        tags: financeTags(title, summary, ["Research"]),
        upvotes: paper.upvotes ?? 0
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const unique = items.filter(
    (item, index, list) => list.findIndex((candidate) => candidate.externalId === item.externalId) === index
  );

  return unique
    .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt) || b.upvotes - a.upvotes)
    .slice(0, FINANCE_PAPER_LIMIT)
    .map(({ upvotes: _upvotes, ...item }, index) => ({ ...item, sourceRank: index + 1 }));
}

function datasetSummary(entry: HuggingFaceDatasetEntry) {
  const description = stripHtml(entry.description ?? "")
    .replace(/See the full description on the dataset page:.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const card = entry.cardData ?? {};
  const asList = (value: string | string[] | undefined) => (Array.isArray(value) ? value : value ? [value] : []);
  const facts = [
    card.task_categories?.length ? `Tasks: ${card.task_categories.slice(0, 4).join(", ")}` : "",
    asList(card.language).length ? `Language: ${asList(card.language).slice(0, 4).join(", ")}` : "",
    asList(card.license).length ? `License: ${asList(card.license).join(", ")}` : "",
    `Likes: ${entry.likes ?? 0} · Downloads: ${entry.downloads ?? 0}`
  ].filter(Boolean);
  return { description, facts };
}

export function parseFinanceDatasets(entries: HuggingFaceDatasetEntry[], source: Source): RawFetchedItem[] {
  const items = entries
    .map((entry) => {
      const id = entry.id?.trim();
      const publishedAt = parseDateGuess(entry.createdAt ?? "");
      if (!id || !publishedAt || entry.private || entry.disabled) return null;

      const { description, facts } = datasetSummary(entry);
      const hubTags = [...(entry.tags ?? []), ...(entry.cardData?.tags ?? [])].join(" ");
      const haystack = `${id} ${description} ${hubTags}`;
      const title = id.split("/").pop() ?? id;

      if (!FINANCE_TERMS.test(haystack) || !isRecent(publishedAt)) return null;
      if (NOISE_TERMS.test(`${title} ${description}`)) return null;

      const likes = entry.likes ?? 0;
      const downloads = entry.downloads ?? 0;
      const hasCard = Boolean(entry.cardData?.task_categories?.length);
      const hasDescription = description.length >= 80;
      if (!(likes >= 3 || downloads >= 300 || (hasCard && hasDescription && downloads >= 100))) return null;

      const snippet = [description || `${id} on the Hugging Face Hub.`, ...facts].join(" · ").slice(0, 1800);
      return {
        title: `${id}`,
        url: `https://huggingface.co/datasets/${id}`,
        externalId: `hf-dataset:${id}`,
        company: "Hugging Face Hub",
        product: source.product,
        publishedAt,
        snippet,
        category: classify(id, `${description} ${hubTags}`),
        tags: financeTags(title, `${description} ${hubTags}`, ["Open Source"]),
        popularity: likes * 20 + downloads
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const unique = items.filter(
    (item, index, list) => list.findIndex((candidate) => candidate.externalId === item.externalId) === index
  );

  return unique
    .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt) || b.popularity - a.popularity)
    .slice(0, FINANCE_DATASET_LIMIT)
    .map(({ popularity: _popularity, ...item }, index) => ({ ...item, sourceRank: index + 1 }));
}

async function fetchJsonArray<T>(url: string): Promise<T[]> {
  const payload = JSON.parse(await fetchText(url)) as unknown;
  return Array.isArray(payload) ? (payload as T[]) : [];
}

export const financePapersAdapter = {
  sourceId: "hf-finance-papers",
  async fetch(source: Source) {
    const urls = source.feedUrls ?? [];
    const batches = await Promise.allSettled(urls.map((url) => fetchJsonArray<HuggingFacePaperSearchEntry>(url)));
    const entries = batches.flatMap((batch) => (batch.status === "fulfilled" ? batch.value : []));
    if (!entries.length && batches.some((batch) => batch.status === "rejected")) {
      const reason = batches.find((batch): batch is PromiseRejectedResult => batch.status === "rejected")?.reason;
      throw reason instanceof Error ? reason : new Error(String(reason));
    }
    return parseFinancePaperSearch(entries, source);
  }
};

export const financeDatasetsAdapter = {
  sourceId: "hf-finance-datasets",
  async fetch(source: Source) {
    const urls = source.feedUrls ?? [];
    const batches = await Promise.allSettled(urls.map((url) => fetchJsonArray<HuggingFaceDatasetEntry>(url)));
    const entries = batches.flatMap((batch) => (batch.status === "fulfilled" ? batch.value : []));
    if (!entries.length && batches.some((batch) => batch.status === "rejected")) {
      const reason = batches.find((batch): batch is PromiseRejectedResult => batch.status === "rejected")?.reason;
      throw reason instanceof Error ? reason : new Error(String(reason));
    }
    return parseFinanceDatasets(entries, source);
  }
};
