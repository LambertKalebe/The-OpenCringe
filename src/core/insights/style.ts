import type { Metrics, PersonMetrics } from '../types';
import type { Archetype, PersonInsights, Style } from './types';

/** Mensagens mínimas de uma pessoa para falar do estilo dela. */
export const STYLE_MINIMUM = 30;

const clamp = (v: number) => Math.min(100, Math.max(0, v));
/** 0 em `low`, 100 em `high`, reto no meio. */
const scale = (v: number, low: number, high: number) => clamp(((v - low) / (high - low)) * 100);

/**
 * Cada perfil recebe uma nota pela distância até um limite fixo e público.
 * Vence a maior. "steady" é o perfil de quem não passa de nenhum limite.
 */
export function findStyle(metrics: Metrics, p: PersonMetrics, x: PersonInsights): Style | null {
  if (p.messages < STYLE_MINIMUM) return null;
  const n = p.messages;
  const share = (v: number) => v / n;
  const perTurn = p.turns ? n / p.turns : 0;
  const speed = p.replyMedianMinutes;
  const words = p.medianWordsPerTurn ?? 0;
  const fair = 1 / Math.max(1, metrics.people.length);
  const answers = x.replyBuckets.reduce((a, b) => a + b, 0);
  const slow = answers ? x.replyBuckets[x.replyBuckets.length - 1] / answers : 0;
  const m = x.marks;
  const warm = m ? ((m.affection ?? 0) + (m.care ?? 0) + (m.support ?? 0) + (m.praise ?? 0)) / n : null;

  const scores: Record<Exclude<Archetype, 'steady'>, number> = {
    lightning: speed === null || answers < 10 ? 0 : speed <= 1 ? 1.6 : speed <= 2 ? 1.2 : 0,
    novelist: words / 18,
    machinegun: perTurn / 3.5,
    detective: p.questionShare / 0.3,
    comedian: share(p.laughs) / 0.25,
    podcaster: share(p.kinds.audio) / 0.12,
    collector: share(p.kinds.sticker + p.kinds.gif) / 0.12,
    owl: p.nightShare / 0.15,
    spark: metrics.people.length > 1 && metrics.conversations >= 10 ? p.startShare / Math.min(0.9, fair * 1.35) : 0,
    sweetheart: warm === null ? 0 : warm / 0.05,
    minimalist: words > 0 ? 3 / Math.max(words, 1) : 0,
    ghost: answers >= 10 ? slow / 0.35 : 0,
    emojist: share(x.emojis) / 0.5,
    journalist: share(p.withLinks) / 0.1,
  };
  const ranked = (Object.entries(scores) as [Archetype, number][]).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]);
  return {
    main: ranked[0]?.[0] ?? 'steady',
    second: ranked[1]?.[0] ?? null,
    axes: {
      pace: speed === null ? null : speed <= 1 ? 100 : clamp(100 * (1 - Math.log(speed) / Math.log(360))),
      depth: clamp((100 * Math.log(1 + words)) / Math.log(26)),
      initiative: scale(p.startShare, 0, Math.min(1, fair * 1.6)),
      curiosity: scale(p.questionShare, 0, 0.3),
      humour: scale(share(p.laughs), 0, 0.25),
      warmth: warm === null ? null : scale(warm, 0, 0.06),
    },
  };
}
