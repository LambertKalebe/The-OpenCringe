import type { TermItem } from '../types';

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036F]/g, '');

/** Maiores contagens; empates em ordem alfabética, sem localeCompare (varia entre aparelhos). */
export function topTerms(counts: Map<string, number>, limit: number): TermItem[] {
  if (counts.size === 0) return [];
  const sorted = Float64Array.from(counts.values()).sort();
  const cutoff = sorted[Math.max(0, sorted.length - limit)];
  const items: (TermItem & { key: string })[] = [];
  for (const [term, count] of counts) if (count >= cutoff) items.push({ term, count, key: fold(term) });
  const cmp = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
  items.sort((x, y) => y.count - x.count || cmp(x.key, y.key) || cmp(x.term, y.term));
  return items.slice(0, limit).map(({ term, count }) => ({ term, count }));
}

export function median(values: number[]): number | null {
  const n = values.length;
  if (n === 0) return null;
  const s = Float64Array.from(values).sort();
  const mid = n >> 1;
  return n % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
