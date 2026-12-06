import assert from "node:assert/strict";
import test from "node:test";
import { createAiBudget } from "../lib/ai/budget";
import { parseLabeledPriceTable, pricingState } from "../lib/pricing/validation";
import { parseDateGuess } from "../lib/radar/adapter-utils";
import { formatRelativeDate, withinDays } from "../lib/utils";
import { calculateFreshnessScore } from "../lib/radar/scoring";
import { pricingSnapshot } from "../lib/data/pricing-snapshot";
import { filterSignals } from "../lib/radar/repository";
import { selectBriefSignals } from "../lib/radar/brief";
import { selectDashboardSections } from "../lib/radar/dashboard";
import { GET as cron } from "../app/api/cron/fetch/route";
import { POST as refresh } from "../app/api/refresh/route";
import { NextRequest } from "next/server";
import { isAllowedRefreshRequest } from "../lib/radar/refresh-origin";
import type { Signal } from "../lib/types";

function signal(id: string, publishedAt: string): Signal {
  return { id, title: id, publishedAt, fetchedAt: new Date().toISOString(), url: `https://openai.com/${id}`,
    sourceId: "openai-news", sourceName: "OpenAI", sourceType: "Official", company: "OpenAI", product: "API", region: "Global",
    category: "Model", summary: id, tags: ["API"], firstHandScore: 80, heatScore: 80, signalScore: 80, rawContentSnippet: id, dedupeHash: id };
}

test("unknown dates never become today and remain readable outside recent filters", () => {
  assert.equal(parseDateGuess("not a date"), "");
  assert.equal(parseDateGuess(""), "");
  assert.equal(parseDateGuess("2999-01-01"), "");
  assert.equal(formatRelativeDate("", "zh"), "日期未知");
  assert.equal(formatRelativeDate("broken", "zh"), "日期未知");
  assert.equal(calculateFreshnessScore(""), 0);
  assert.equal(calculateFreshnessScore("2999-01-01"), 0);
  const items = [signal("unknown", ""), signal("recent", new Date(Date.now() - 60000).toISOString()), signal("future", "2999-01-01")];
  assert.equal(withinDays("2999-01-01", 7), false);
  assert.deepEqual(filterSignals(items, { timeRange: "7d" }).map(item => item.id), ["recent"]);
  assert.equal(filterSignals(items, {}).at(-1)?.id, "unknown");
  assert.deepEqual(selectBriefSignals(items).map(item => item.id), ["recent"]);
  assert.deepEqual(selectDashboardSections(items).recentSignals.map(item => item.id), ["recent"]);
});

test("AI budget counts attempts, supports disabling and enforces deadline", () => {
  let now = 1000;
  const budget = createAiBudget("2", () => now);
  assert.equal(budget.take(), true);
  assert.equal(budget.take(), true);
  assert.equal(budget.take(), false);
  assert.equal(budget.remaining(), 0);
  assert.equal(createAiBudget("0").take(), false);
  assert.equal(createAiBudget("999").remaining(), 20);
  assert.equal(createAiBudget("invalid").remaining(), 8);
  const timed = createAiBudget("8", () => now);
  now += 35000;
  assert.equal(timed.take(), false);
});

function table(headers: string[], cells: string[]) {
  return `<table><tr>${headers.map(value => `<th>${value}</th>`).join("")}</tr><tr>${cells.map(value => `<td>${value}</td>`).join("")}</tr></table>`;
}

test("price extraction follows labeled columns, not numeric position", () => {
  const html = table(["Model", "Output USD / 1M tokens", "Cache read USD / 1M tokens", "Input USD / 1M tokens"], ["MiniMax-M3", "$1.2", "$0.03", "$0.3"]);
  const parsed = parseLabeledPriceTable(html, /^MiniMax-M3$/, "USD");
  assert.equal(parsed?.headlinePrice, "$0.3 / 1M input");
  assert.equal(parsed?.secondaryPrice, "$1.2 / 1M output");
  assert.match(parsed?.evidenceExcerpt ?? "", /Cache read/);
});

test("price extraction rejects ambiguous columns, missing units and contradictory tiers", () => {
  assert.equal(parseLabeledPriceTable(table(["Model", "Input", "Output"], ["MiniMax-M3", "$0.3", "$1.2"]), /^MiniMax-M3$/, "USD"), null);
  const headers = ["Model", "Input USD / 1M tokens", "Output USD / 1M tokens"];
  const standard = table(headers, ["MiniMax-M3", "$0.3", "$1.2"]);
  assert.equal(parseLabeledPriceTable(standard + table(headers, ["MiniMax-M3", "$0.6", "$2.4"]), /^MiniMax-M3$/, "USD"), null);
  assert.equal(parseLabeledPriceTable(table(headers, ["MiniMax-M3", "$0.1 $0.3", "$1.2"]), /^MiniMax-M3$/, "USD"), null);
  assert.equal(parseLabeledPriceTable(table(["Model", "Input USD / 1M tokens", "Input long USD / 1M tokens", "Output USD / 1M tokens"], ["MiniMax-M3", "$0.3", "$0.6", "$1.2"]), /^MiniMax-M3$/, "USD"), null);
});

test("legacy, parsed and expired prices cannot appear verified", () => {
  const now = Date.now();
  const fresh = { ...pricingSnapshot[0], verifiedAt: new Date(now).toISOString(), verificationStatus: "verified" as const };
  assert.equal(pricingState(fresh, now), "unverified");
  const parsed = { ...fresh, verificationStatus: "parsed" as const, evidenceExcerpt: "Official source excerpt" };
  assert.equal(pricingState(parsed, now), "parsed");
  assert.equal(pricingState({ ...parsed, lastAttemptedAt: new Date(now - 2 * 86400000).toISOString() }, now), "stale");
  assert.equal(pricingState({ ...fresh, scopeConfirmed: true, evidenceExcerpt: "Official source excerpt" }, now), "verified");
});

test("cron fails closed without secret and rejects a wrong token", async () => {
  const previous = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    assert.equal((await cron(new NextRequest("http://localhost/api/cron/fetch"))).status, 401);
    process.env.CRON_SECRET = "test-only-secret";
    assert.equal((await cron(new NextRequest("http://localhost/api/cron/fetch", { headers: { authorization: "Bearer wrong" } }))).status, 401);
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});

test("refresh rejects cross-site requests before any external work", async () => {
  const response = await refresh(new NextRequest("http://localhost/api/refresh", {
    method: "POST", headers: { origin: "https://unrelated.example", "sec-fetch-site": "cross-site" }
  }));
  assert.equal(response.status, 403);
});

test("same-origin browser requests work behind an HTTPS reverse proxy", () => {
  assert.equal(isAllowedRefreshRequest(new Headers({ origin: "https://preview.example", "sec-fetch-site": "same-origin" }), "http://localhost:41293"), true);
  assert.equal(isAllowedRefreshRequest(new Headers({ origin: "https://other.example", "sec-fetch-site": "cross-site" }), "http://localhost:41293"), false);
  assert.equal(isAllowedRefreshRequest(new Headers({ origin: "https://other.example" }), "http://localhost:41293"), false);
  assert.equal(isAllowedRefreshRequest(new Headers({ origin: "null" }), "http://localhost:41293"), false);
});