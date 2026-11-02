import type { PriceSnapshotEntry } from "@/lib/data/pricing-snapshot";
import { stripHtml } from "@/lib/radar/adapter-utils";

export function pricingState(entry: PriceSnapshotEntry, now = Date.now()): "verified" | "parsed" | "stale" | "unverified" {
  const checked = Date.parse(entry.lastAttemptedAt ?? entry.verifiedAt);
  if (Number.isFinite(checked) && now - checked > 24 * 3600000) return "stale";
  if (!Number.isFinite(checked) || checked > now + 60000) return "unverified";
  if (entry.verificationStatus === "stale") return "stale";
  if (entry.verificationStatus === "verified" && entry.evidenceExcerpt && entry.scopeConfirmed === true) return "verified";
  if (entry.verificationStatus === "parsed" && entry.evidenceExcerpt) return "parsed";
  return "unverified";
}

export function parseLabeledPriceTable(html: string, model: RegExp, currency: "USD" | "CNY") {
  const matches: Array<{ product: string; headlinePrice: string; secondaryPrice: string; evidenceExcerpt: string }> = [];
  for (const table of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
    const rows = [...table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(row =>
      [...row[1].matchAll(/<(?:th|td)\b([^>]*)>([\s\S]*?)<\/(?:th|td)>/gi)].map(cell => ({
        text: stripHtml(cell[2]), span: /(?:rowspan|colspan)\s*=/i.test(cell[1])
      }))
    );
    const headerIndex = rows.findIndex(row => row.some(cell => /input|输入/i.test(cell.text)) && row.some(cell => /output|输出/i.test(cell.text)));
    if (headerIndex < 0) continue;
    const headers = rows[headerIndex];
    if (headers.some(cell => cell.span)) continue;
    const inputColumns = headers.flatMap((cell, index) => /input|输入/i.test(cell.text) && !/cache|缓存|batch|批量|write|read|命中/i.test(cell.text) ? [index] : []);
    const outputColumns = headers.flatMap((cell, index) => /output|输出/i.test(cell.text) && !/batch|批量/i.test(cell.text) ? [index] : []);
    if (inputColumns.length !== 1 || outputColumns.length !== 1) continue;
    for (const row of rows.slice(headerIndex + 1)) {
      if (row.length !== headers.length || row.some(cell => cell.span) || !model.test(row[0]?.text ?? "")) continue;
      const values = [inputColumns[0], outputColumns[0]].map(index => {
        const cell = row[index].text;
        const evidence = `${headers[index].text} ${cell}`;
        if (!/(?:1\s*M|M\s*Tok|million|百万)/i.test(evidence)) return null;
        if (currency === "USD" ? !/\$|USD/i.test(evidence) : !/¥|￥|元|CNY/i.test(evidence)) return null;
        if (/起|starting|promotion|discount|优惠|促销|<del|<s\b/i.test(cell)) return null;
        const match = cell.match(/^\s*(?:US\$|\$|¥|￥)?\s*(\d+(?:\.\d+)?)\s*(?:元|USD|CNY)?\s*(?:\/\s*(?:1\s*M(?:\s*tokens?)?|M\s*Tok|百万(?:\s*tokens?)?))?\s*$/i);
        return match && Number.isFinite(Number(match[1])) ? match[1] : null;
      });
      if (values.some(value => value === null)) continue;
      const symbol = currency === "USD" ? "$" : "¥";
      matches.push({
        product: row[0].text,
        headlinePrice: `${symbol}${values[0]} / 1M input`,
        secondaryPrice: `${symbol}${values[1]} / 1M output`,
        evidenceExcerpt: `${headers.map(cell => cell.text).join(" | ")} → ${row.map(cell => cell.text).join(" | ")}`.slice(0, 1600)
      });
    }
  }
  const unique = matches.filter((entry, index) => matches.findIndex(candidate => candidate.product === entry.product && candidate.headlinePrice === entry.headlinePrice && candidate.secondaryPrice === entry.secondaryPrice) === index);
  if (unique.some(entry => unique.filter(candidate => candidate.product === entry.product).length > 1)) return null;
  return unique.sort((a, b) => b.product.localeCompare(a.product, "en", { numeric: true }))[0] ?? null;
}
