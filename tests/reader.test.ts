import test from "node:test";
import assert from "node:assert/strict";
import { buildMarkdown, follows, freshReaderState, isSignal, parseReaderState, safeUrl } from "../components/reader/model";
import type { Signal } from "../lib/types";

const signal: Signal = {
  id: "news-1", title: "API update", titleZh: "API 更新", url: "https://example.com/news(1)", sourceId: "official", sourceName: "Official release notes", sourceType: "Official", company: "Provider", product: "API", region: "Global", category: "Feature", publishedAt: "2026-09-10T10:00:00Z", fetchedAt: "2026-09-11T01:00:00Z", summary: "A new capability", tags: ["API"], firstHandScore: 90, heatScore: 30, signalScore: 70, rawContentSnippet: "Release text", dedupeHash: "news-1"
};

test("reader starts with private empty preferences and validates stored arrays", () => {
  assert.deepEqual(parseReaderState(null), freshReaderState());
  const state = parseReaderState(JSON.stringify({ version: 1, companies: ["Provider", "Provider", 1], topics: ["API"], readIds: [null, "news-1"], lastVisit: "bad" }));
  assert.deepEqual(state.companies, ["Provider"]);
  assert.deepEqual(state.readIds, ["news-1"]);
  assert.equal(state.lastVisit, null);
  assert.throws(() => parseReaderState("invalid"));
  assert.throws(() => parseReaderState('{"version":2}'));
});

test("follows matches a company OR topic, never all items by default", () => {
  const state = freshReaderState();
  assert.equal(follows(signal, state), false);
  assert.equal(follows(signal, { ...state, companies: ["Provider"] }), true);
  assert.equal(follows(signal, { ...state, topics: ["API"] }), true);
  assert.equal(follows(signal, { ...state, topics: ["Research"] }), false);
});

test("backup import rejects executable links and malformed render fields", () => {
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(isSignal({ ...signal, titleZh: { malicious: true } }), false);
  assert.equal(isSignal({ ...signal, tags: [{}] }), false);
  assert.equal(isSignal(signal), true);
  const state = parseReaderState(JSON.stringify({ version: 1, saved: { good: signal, "news-1": signal, bad: { ...signal, id: "bad", url: "javascript:alert(1)" } }, brief: { "news-1": { signal, note: "Our analysis" }, broken: { signal } } }));
  assert.deepEqual(Object.keys(state.saved), ["news-1"]);
  assert.deepEqual(Object.keys(state.brief), ["news-1"]);
});

test("briefing keeps source links, original date and clearly identified personal notes", () => {
  const markdown = buildMarkdown([{ signal, note: "Check integration" }], "Weekly briefing", "company", "zh", new Date("2026-09-11T08:00:00Z"));
  assert.match(markdown, /## Provider/);
  assert.match(markdown, /API 更新/);
  assert.match(markdown, /Official release notes/);
  assert.match(markdown, /https:\/\/example.com\/news%281%29/);
  assert.match(markdown, /我的备注: Check integration/);
  assert.match(markdown, /发布日期/);
});

test("briefing groups by first topic and escapes untrusted Markdown headings", () => {
  const markdown = buildMarkdown([{ signal: { ...signal, titleZh: "[click](javascript:alert(1))" }, note: "<script>" }], "# Title", "topic", "zh");
  assert.match(markdown, /## API 接入/);
  assert.ok(markdown.includes("\\[click\\]"));
  assert.ok(markdown.includes("\\<script\\>"));
});
