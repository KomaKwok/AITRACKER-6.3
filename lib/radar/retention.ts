import { Signal, Source } from "@/lib/types";
import { dateTimestamp, sourceTrack } from "@/lib/utils";

export const PRODUCT_HISTORY_DAYS = 180;
export const MAX_SIGNALS_PER_PRODUCT_SOURCE = 40;
export const MIN_RETAINED_SIGNALS_PER_SOURCE = 6;
export const PAPER_BATCH_SIZE = 10;
export const FINANCE_HISTORY_DAYS = 180;
export const MAX_SIGNALS_PER_FINANCE_SOURCE = 60;

function uniqueSignals(signals: Signal[]) {
  const seen = new Set<string>();
  return signals.filter((signal) => {
    const key = signal.dedupeHash || signal.id;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function newestFirst(a: Signal, b: Signal) {
  return dateTimestamp(b.publishedAt) - dateTimestamp(a.publishedAt);
}

export function mergeSourceHistory(input: {
  existingSignals: Signal[];
  freshSignals: Signal[];
  source: Source;
  now?: Date;
}) {
  const existingForSource = input.existingSignals.filter((signal) => signal.sourceId === input.source.id);
  const merged = uniqueSignals([...input.freshSignals, ...existingForSource]);
  const track = sourceTrack(input.source);
  if (track === "finance") {
    const cutoff = (input.now ?? new Date()).getTime() - FINANCE_HISTORY_DAYS * 24 * 60 * 60 * 1000;
    const newest = merged.sort(newestFirst);
    const inWindow = newest
      .filter((signal) => (dateTimestamp(signal.publishedAt) || dateTimestamp(signal.fetchedAt)) >= cutoff)
      .slice(0, MAX_SIGNALS_PER_FINANCE_SOURCE);
    return uniqueSignals([...inWindow, ...newest.slice(0, MIN_RETAINED_SIGNALS_PER_SOURCE)]).slice(
      0,
      MAX_SIGNALS_PER_FINANCE_SOURCE
    );
  }
  if (track === "research") {
    if (!input.freshSignals.length) {
      return existingForSource
        .sort((a, b) => (a.sourceRank ?? 99) - (b.sourceRank ?? 99) || newestFirst(a, b))
        .slice(0, PAPER_BATCH_SIZE);
    }
    const freshBatch = uniqueSignals(input.freshSignals).sort(
      (a, b) => (a.sourceRank ?? 99) - (b.sourceRank ?? 99)
    );
    return uniqueSignals([...freshBatch, ...existingForSource.sort(newestFirst)]).slice(0, PAPER_BATCH_SIZE);
  }

  const cutoff = (input.now ?? new Date()).getTime() - PRODUCT_HISTORY_DAYS * 24 * 60 * 60 * 1000;
  const newest = merged.sort(newestFirst);
  const inWindow = newest
    .filter((signal) => (dateTimestamp(signal.publishedAt) || dateTimestamp(signal.fetchedAt)) >= cutoff)
    .slice(0, MAX_SIGNALS_PER_PRODUCT_SOURCE);
  return uniqueSignals([...inWindow, ...newest.slice(0, MIN_RETAINED_SIGNALS_PER_SOURCE)]).slice(
    0,
    MAX_SIGNALS_PER_PRODUCT_SOURCE
  );
}