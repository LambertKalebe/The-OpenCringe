import { monthLabel } from '../dataset/calendar';
import type { TextStats } from '../text';
import type { Dataset, Excerpt, MarkKey, ParsedMessage } from '../types';
import { DRY, GREETING, RULE_MATCHERS, SWEARS } from './rules';

export { ALL_RULES, GREEN_RULES, RED_RULES, SERIOUS_RULES } from './rules';

/** Mensagens longas costumam ser texto colado; só o começo é examinado. */
const MAX_SCAN = 600;
const EXCERPT_CHARS = 180;
/** Trechos guardados por sinal e pessoa, espalhados pela conversa inteira. */
export const EXCERPTS_PER_RULE = 12;

const FOLD: Record<string, string> = {};
for (const [to, from] of Object.entries({ a: 'áàâãä', e: 'éèêë', i: 'íìîï', o: 'óòôõö', u: 'úùûü', c: 'ç', n: 'ñ', "'": '’' })) {
  for (const ch of from) FOLD[ch] = to;
}

/** Minúsculas, sem acento e com espaços simples. Tabela fixa: `normalize('NFD')` é lento no celular. */
export function foldText(text: string): string {
  return text.toLowerCase().replace(/[áàâãäéèêëíìîïóòôõöúùûüçñ’]/g, (c) => FOLD[c]).replace(/\s+/g, ' ').trim();
}

const LINK = /(?:https?:\/\/|www\.)\S+/gi;

export function readMarks(text: string, words: number): MarkKey[] {
  if (words === 0) return [];
  const folded = foldText(text.length > MAX_SCAN ? text.slice(0, MAX_SCAN) : text);
  const marks: MarkKey[] = [];
  const tokens = folded.match(/[a-z]+/g) ?? [];
  if (words <= 2 && tokens.length > 0 && tokens.every((w) => DRY.has(w)) && !folded.includes('?')) marks.push('dry');
  if (tokens.some((w) => SWEARS.has(w))) marks.push('swear');
  if (GREETING.test(folded)) marks.push('greeting');
  if (words >= 2) {
    const letters = text.replace(LINK, '').replace(/[^\p{L}]/gu, '');
    if (letters.length >= 8 && letters === letters.toUpperCase() && letters !== letters.toLowerCase() && !/^(?:[KHAUSR]+)$/.test(letters)) marks.push('shout');
  }
  for (const { rule, test } of RULE_MATCHERS) if (test.test(folded)) marks.push(rule);
  return marks;
}

function cut(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= EXCERPT_CHARS ? clean : `${clean.slice(0, EXCERPT_CHARS - 1).replace(/[\uD800-\uDBFF]$/, '').trimEnd()}…`;
}

const isRule = (mark: MarkKey): mark is Excerpt['rule'] => RULE_MATCHERS.some((r) => r.rule === mark);

export function createSignalReader(keepExcerpts: boolean) {
  const counts = new Map<string, { month: number; a: number; mark: MarkKey; count: number }>();
  const kept = new Map<string, { items: Excerpt[]; seen: number; step: number }>();

  /** Lista de tamanho fixo e espaçada: quando enche, fica com um a cada dois e dobra o passo. */
  const keep = (excerpt: Excerpt) => {
    const key = `${excerpt.rule}:${excerpt.a}`;
    let slot = kept.get(key);
    if (!slot) kept.set(key, (slot = { items: [], seen: 0, step: 1 }));
    if (slot.seen++ % slot.step !== 0) return;
    slot.items.push(excerpt);
    if (slot.items.length > EXCERPTS_PER_RULE * 2) {
      slot.items = slot.items.filter((_, i) => i % 2 === 0);
      slot.step *= 2;
    }
  };

  return {
    read(message: ParsedMessage, a: number, month: number, stats: TextStats): void {
      const marks = readMarks(message.text, stats.words);
      if (message.edited) marks.push('edited');
      for (const mark of marks) {
        const key = `${month}:${a}:${mark}`;
        const row = counts.get(key);
        if (row) row.count++;
        else counts.set(key, { month, a, mark, count: 1 });
        if (keepExcerpts && isRule(mark)) keep({ rule: mark, ts: message.ts, a, text: cut(message.text) });
      }
    },
    finish(): Pick<Dataset, 'marks' | 'excerpts'> {
      const excerpts = [...kept.values()].flatMap(({ items }) => {
        const step = Math.max(1, items.length / EXCERPTS_PER_RULE);
        return Array.from({ length: Math.min(items.length, EXCERPTS_PER_RULE) }, (_, i) => items[Math.floor(i * step)]);
      });
      return {
        marks: [...counts.values()].map(({ month, ...rest }) => ({ month: monthLabel(month), ...rest })),
        excerpts: excerpts.sort((x, y) => x.ts - y.ts),
      };
    },
  };
}
