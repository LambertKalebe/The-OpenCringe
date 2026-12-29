import type { Metrics, PersonMetrics } from '../types';
import type { Award, AwardKey, PersonInsights } from './types';

interface Rule {
  key: AwardKey;
  pick(p: PersonMetrics, x: PersonInsights): number | null;
  /** abaixo disso ninguém leva */
  min: number;
  lowest?: boolean;
}

const per = (n: number | undefined, p: PersonMetrics) => (p.messages ? (n ?? 0) / p.messages : 0);

const RULES: Rule[] = [
  { key: 'talkative', pick: (p) => p.share, min: 0.01 },
  { key: 'starter', pick: (p) => p.startShare, min: 0.01 },
  { key: 'fastest', pick: (p) => (p.repliesMeasured >= 10 ? p.replyMedianMinutes : null), min: 0, lowest: true },
  { key: 'closer', pick: (p) => p.ends, min: 3 },
  { key: 'owl', pick: (p) => p.nightShare, min: 0.03 },
  { key: 'early', pick: (_, x) => x.earlyShare, min: 0.05 },
  { key: 'funny', pick: (p) => per(p.laughs, p), min: 0.03 },
  { key: 'curious', pick: (p) => p.questionShare, min: 0.05 },
  { key: 'novelist', pick: (p) => p.medianWordsPerTurn, min: 5 },
  { key: 'photographer', pick: (p) => p.kinds.image + p.kinds.video + p.kinds.media, min: 5 },
  { key: 'podcaster', pick: (p) => p.kinds.audio, min: 5 },
  { key: 'stickers', pick: (p) => p.kinds.sticker + p.kinds.gif, min: 5 },
  { key: 'emojis', pick: (_, x) => x.emojis, min: 10 },
  { key: 'linker', pick: (p) => p.withLinks, min: 3 },
  { key: 'regretful', pick: (p) => p.kinds.deleted, min: 3 },
  { key: 'sweet', pick: (p, x) => per((x.marks?.affection ?? 0) + (x.marks?.praise ?? 0) + (x.marks?.care ?? 0), p), min: 0.005 },
  { key: 'polite', pick: (p, x) => per((x.marks?.gratitude ?? 0) + (x.marks?.repair ?? 0) + (x.marks?.greeting ?? 0), p), min: 0.01 },
  { key: 'swearer', pick: (p, x) => per(x.marks?.swear, p), min: 0.005 },
  { key: 'shouter', pick: (p, x) => per(x.marks?.shout, p), min: 0.005 },
  { key: 'monologue', pick: (_, x) => x.monologue?.count ?? null, min: 5 },
  { key: 'silent', pick: (p) => p.messages, min: 1, lowest: true },
];

/** Um vencedor por prêmio. Em empate ninguém leva. Quem escreveu muito pouco fica fora das porcentagens. */
export function findAwards(metrics: Metrics, insights: PersonInsights[]): Award[] {
  if (metrics.people.length < 2) return [];
  const floor = Math.min(20, metrics.total * 0.02);
  const awards: Award[] = [];
  for (const { key, pick, min, lowest } of RULES) {
    // "Fantasma do grupo" só faz sentido com plateia.
    if (key === 'silent' && metrics.people.length < 4) continue;
    const found = metrics.people
      .map((p, i) => ({ person: i, value: key === 'silent' || p.messages >= floor ? pick(p, insights[i]) : null }))
      .filter((c): c is { person: number; value: number } => c.value !== null && c.value >= min)
      .sort((a, b) => (lowest ? a.value - b.value : b.value - a.value));
    if (found.length === 0 || (found.length > 1 && found[0].value === found[1].value)) continue;
    awards.push({ key, ...found[0] });
  }
  return awards;
}
