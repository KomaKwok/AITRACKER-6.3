export type Region = "Global" | "China";

export type SourceType = "Official" | "Research";

export type SourceTrack = "product" | "research" | "finance";

export type FetchStrategy =
  | "openai-api-changelog"
  | "openai-news"
  | "anthropic-api-release-notes"
  | "anthropic-claude-release-notes"
  | "deepseek-api-updates"
  | "minimax-agent-changelog"
  | "doubao-product-announcements"
  | "doubao-model-announcements"
  | "arxiv-ai-papers"
  | "huggingface-daily-papers"
  | "huggingface-paper-search"
  | "huggingface-dataset-hub";

export type SignalCategory = "Feature" | "Model" | "Platform" | "Deprecation" | "Pricing" | "Paper" | "Benchmark" | "Dataset";

export type Tag =
  | "Agent"
  | "Coding"
  | "Search"
  | "Multimodal"
  | "Open Source"
  | "Enterprise"
  | "Model Release"
  | "API"
  | "Infrastructure"
  | "Research"
  | "Finance";

export interface Signal {
  id: string;
  title: string;
  titleZh?: string;
  url: string;
  externalId?: string;
  sourceId: string;
  sourceName: string;
  sourceType: SourceType;
  track?: SourceTrack;
  company: string;
  product: string;
  region: Region;
  category: SignalCategory;
  publishedAt: string;
  fetchedAt: string;
  firstSeenAt?: string;
  summary: string;
  tags: Tag[];
  firstHandScore: number;
  heatScore: number;
  signalScore: number;
  rawContentSnippet: string;
  dedupeHash: string;
  sourceRank?: number;
  status?: "released" | "developing";
}

export interface Source {
  id: string;
  name: string;
  company: string;
  product: string;
  url: string;
  feedUrls?: string[];
  fallbackUrls?: string[];
  sitemapUrl?: string;
  region: Region;
  sourceType: SourceType;
  track?: SourceTrack;
  priority: number;
  fetchStrategy: FetchStrategy;
  minRefreshIntervalHours?: number;
  active: boolean;
  lastFetchedAt: string | null;
  lastSuccessfulAt?: string | null;
  lastFetchStatus?: "success" | "empty" | "error";
  lastFetchMessage?: string | null;
}

export interface DashboardBrief {
  headline: string;
  headlineZh: string;
  summary: string;
  summaryZh: string;
  bullets: string[];
  bulletsZh: string[];
  generatedAt: string;
  sourceSignalIds: string[];
}

export interface RadarStore {
  sources: Source[];
  signals: Signal[];
  brief?: DashboardBrief;
  lastUpdatedAt: string | null;
  lastCheckedAt?: string;
  refreshReport?: {
    newSignals: number;
    changedSignals: number;
    successfulSources: number;
    failedSources: number;
    emptySources: number;
  };
}