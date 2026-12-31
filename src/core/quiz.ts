import type { Insights } from './insights/types';
import type { Metrics } from './types';

export type WhoKey = 'messages' | 'starts' | 'fast' | 'ends' | 'night' | 'laughs' | 'questions' | 'long' | 'emojis' | 'monologue' | 'deleted' | 'audio';
export type NumberKey = 'total' | 'streak' | 'busiest' | 'peakHour' | 'silence';
export type Question =
  | { type: 'who'; key: WhoKey; options: number[]; answer: number; values: number[] }
  | { type: 'word' | 'emoji'; term: string; options: number[]; answer: number }
  | { type: 'number'; key: NumberKey; options: number[]; answer: number };

/** Gerador pequeno e repetível: a mesma semente dá o mesmo jogo. */
export function createRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const niceRound = (n: number) => {
  if (n < 20) return Math.max(1, Math.round(n));
  const unit = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / unit) * unit;
};

/** `answer` é sempre a posição em `options`. */
export function buildQuiz(metrics: Metrics, insights: Insights, seed: number, size = 10): Question[] {
  const random = createRandom(seed);
  const { people } = metrics;
  const main = people.map((_, i) => i).sort((a, b) => people[b].messages - people[a].messages).slice(0, 4).filter((i) => people[i].messages > 0);
  const questions: Question[] = [];

  const who = (key: WhoKey, pick: (i: number) => number | null, lowest = false) => {
    if (main.length < 2) return;
    const values = main.map((i) => ({ i, v: pick(i) }));
    if (values.some((x) => x.v === null)) return;
    const sorted = (values as { i: number; v: number }[]).sort((a, b) => (lowest ? a.v - b.v : b.v - a.v));
    // Diferença pequena demais seria sorteio, não memória.
    if (Math.abs(sorted[0].v - sorted[1].v) < Math.max(Math.abs(sorted[0].v), Math.abs(sorted[1].v)) * 0.08) return;
    const options = shuffle(main, random);
    questions.push({ type: 'who', key, options, answer: options.indexOf(sorted[0].i), values: options.map((i) => pick(i) ?? 0) });
  };
  who('messages', (i) => people[i].messages);
  who('starts', (i) => people[i].starts);
  who('fast', (i) => people[i].replyMedianMinutes, true);
  who('ends', (i) => people[i].ends);
  who('night', (i) => people[i].nightShare);
  who('laughs', (i) => people[i].laughs);
  who('questions', (i) => people[i].questionTurns);
  who('long', (i) => people[i].longest?.chars ?? 0);
  who('emojis', (i) => insights.people[i].emojis);
  who('monologue', (i) => insights.people[i].monologue?.count ?? 1);
  who('deleted', (i) => people[i].kinds.deleted);
  who('audio', (i) => people[i].kinds.audio);

  if (main.length >= 2) {
    for (const i of main) {
      for (const { term } of insights.people[i].signature.slice(0, 2)) {
        const options = shuffle(main, random);
        questions.push({ type: 'word', term, options, answer: options.indexOf(i) });
      }
      const emoji = people[i].topEmojis.find((e) => main.every((o) => o === i || e.count >= 2 * (people[o].topEmojis.find((x) => x.term === e.term)?.count ?? 0)));
      if (emoji && emoji.count >= 5) {
        const options = shuffle(main, random);
        questions.push({ type: 'emoji', term: emoji.term, options, answer: options.indexOf(i) });
      }
    }
  }

  const number = (key: NumberKey, value: number, choices: number[]) => {
    const options = shuffle([...new Set([value, ...choices])].slice(0, 4), random);
    if (options.length === 4) questions.push({ type: 'number', key, options, answer: options.indexOf(value) });
  };
  const around = (value: number) => shuffle([0.4, 0.65, 1.5, 2.2], random).map((f) => niceRound(value * f)).filter((n) => n !== value);
  number('total', metrics.total, around(metrics.total));
  if (metrics.streak && metrics.streak.days >= 5) number('streak', metrics.streak.days, around(metrics.streak.days));
  if (metrics.busiestDay && metrics.busiestDay.count >= 10) number('busiest', metrics.busiestDay.count, around(metrics.busiestDay.count));
  if (metrics.longestSilence) {
    const days = Math.round((metrics.longestSilence.to - metrics.longestSilence.from) / 86_400_000);
    if (days >= 4) number('silence', days, around(days));
  }
  const hours = Array.from({ length: 24 }, (_, h) => metrics.heatmap.reduce((sum, d) => sum + d[h], 0));
  const peak = hours.indexOf(Math.max(...hours));
  number('peakHour', peak, shuffle([4, 8, 12, 16, 20], random).map((d) => (peak + d) % 24));

  return shuffle(questions, random).slice(0, size);
}
