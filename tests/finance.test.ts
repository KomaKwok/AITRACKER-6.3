import assert from "node:assert/strict";
import test from "node:test";
import { defaultSources } from "@/lib/data/default-sources";
import { parseFinanceDatasets, parseFinancePaperSearch } from "@/lib/radar/sources/finance";
import { mergeSourceHistory } from "@/lib/radar/retention";
import { selectBriefSignals } from "@/lib/radar/brief";
import { selectDashboardSections } from "@/lib/radar/dashboard";
import { isFinanceSignal, signalTrack } from "@/lib/utils";
import type { Signal } from "@/lib/types";

const papersSource = defaultSources.find((source) => source.id === "hf-finance-papers")!;
const datasetsSource = defaultSources.find((source) => source.id === "hf-finance-datasets")!;
const daysAgo = (days: number) => new Date(Date.now() - days * 86400000).toISOString();

test("finance paper search keeps only recent finance benchmark/dataset papers and labels them", () => {
  const items = parseFinancePaperSearch([
    { paper: { id: "2610.00001v2", title: "FinEval-X: A Benchmark for Financial Reasoning", summary: "We introduce a benchmark covering earnings call reasoning.", publishedAt: daysAgo(3), upvotes: 4 } },
    { paper: { id: "2610.00002", title: "EDGAR Filings Corpus", summary: "A large dataset of SEC filings for financial NLP training.", publishedAt: daysAgo(10), upvotes: 1 } },
    { paper: { id: "2401.00003", title: "Old Finance Benchmark", summary: "A benchmark for financial QA.", publishedAt: "2024-01-01T00:00:00Z" } },
    { paper: { id: "2610.00004", title: "Vision Transformers at Scale", summary: "A dataset of images for benchmark evaluation.", publishedAt: daysAgo(1) } },
    { paper: { id: "2610.00001", title: "FinEval-X: A Benchmark for Financial Reasoning", summary: "Duplicate entry.", publishedAt: daysAgo(3) } }
  ], papersSource);
  assert.deepEqual(items.map((item) => item.externalId), ["fin-paper:2610.00001", "fin-paper:2610.00002"]);
  assert.equal(items[0].category, "Benchmark");
  assert.equal(items[1].category, "Dataset");
  assert.ok(items.every((item) => item.tags?.includes("Finance")));
  assert.equal(items[0].url, "https://huggingface.co/papers/2610.00001");
});

test("finance dataset hub filters marketing templates and empty repos, keeps credible datasets", () => {
  const items = parseFinanceDatasets([
    { id: "VividLedgers/budget-spreadsheet-finance-tracker", description: "DOWNLOAD NOW ($9.99) One-Time Fee. Lifetime Ownership. finance tracker", likes: 0, downloads: 0, createdAt: daysAgo(1) },
    { id: "someone/tmp-finance", description: "finance notes", likes: 0, downloads: 2, createdAt: daysAgo(1) },
    { id: "lab/sec-10k-financial-reports", description: "A corpus of annual financial reports with structured tables for financial NLP research and evaluation; includes train/test splits and licensing notes for commercial use.", likes: 0, downloads: 150, createdAt: daysAgo(2), cardData: { license: "cc-by-4.0", task_categories: ["question-answering"], language: ["en"] } },
    { id: "fresh/finance-image-depth", description: "A finance dataset with images and depth maps, generated for a class project with mixed quality labels and no card.", likes: 0, downloads: 40, createdAt: daysAgo(1), cardData: { license: "mit" } },
    { id: "quant/stock-returns-benchmark", description: "Daily stock returns benchmark.", likes: 5, downloads: 10, createdAt: daysAgo(5), tags: ["finance"] },
    { id: "old/finance-dataset", description: "Old but popular finance dataset.", likes: 200, downloads: 10000, createdAt: "2024-01-01T00:00:00Z" },
    { id: "img/cats", description: "Pictures of cats for classification.", likes: 50, downloads: 5000, createdAt: daysAgo(1) }
  ], datasetsSource);
  assert.deepEqual(items.map((item) => item.externalId), ["hf-dataset:lab/sec-10k-financial-reports", "hf-dataset:quant/stock-returns-benchmark"]);
  assert.equal(items[0].category, "Dataset");
  assert.equal(items[1].category, "Benchmark");
  assert.match(items[0].snippet, /License: cc-by-4.0/);
  assert.match(items[0].snippet, /Downloads: 150/);
});

function financeSignal(id: string, days: number, extra: Partial<Signal> = {}): Signal {
  return {
    id, dedupeHash: id, title: id, url: `https://huggingface.co/papers/${id}`, sourceId: papersSource.id, sourceName: papersSource.name,
    sourceType: "Research", track: "finance", company: "Research Community", product: papersSource.product, region: "Global", category: "Benchmark",
    publishedAt: daysAgo(days), fetchedAt: new Date().toISOString(), summary: id, rawContentSnippet: id, tags: ["Finance", "Research"],
    firstHandScore: 80, heatScore: 80, signalScore: 95, ...extra
  };
}

test("finance track accumulates rolling history and stays out of the product brief and dashboard", () => {
  const existing = [financeSignal("a", 20), financeSignal("b", 40), financeSignal("stale", 400)];
  const merged = mergeSourceHistory({ existingSignals: existing, freshSignals: [financeSignal("c", 1)], source: papersSource });
  assert.deepEqual(merged.map((signal) => signal.id), ["c", "a", "b", "stale"]);
  const unchanged = mergeSourceHistory({ existingSignals: merged, freshSignals: [], source: papersSource });
  assert.equal(unchanged.length, merged.length);

  assert.equal(signalTrack(financeSignal("x", 1)), "finance");
  assert.equal(isFinanceSignal({ sourceId: "openai-news", category: "Model" }), false);
  assert.equal(isFinanceSignal({ sourceId: "hf-finance-datasets", category: "Dataset" }), true);
  const items = [financeSignal("fin", 0), financeSignal("news", 1, { sourceId: "openai-news", track: "product", category: "Model", company: "OpenAI" })];
  assert.deepEqual(selectBriefSignals(items).map((signal) => signal.id), ["news"]);
  assert.deepEqual(selectDashboardSections(items).recentSignals.map((signal) => signal.id), ["news"]);
});
