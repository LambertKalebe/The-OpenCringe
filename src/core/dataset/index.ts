import { createSampler, type SampleOptions } from '../signals/sample';
import { createSignalReader } from '../signals';
import { analyzeText } from '../text';
import type { Dataset, EventRow, ParsedMessage, Participant, TermCount } from '../types';
import { createMonthReader, monthLabel } from './calendar';

export { decodeDataset, encodeDataset } from './codec';

export const MAX_WORD_ROWS = 60_000;

export interface BuildOptions {
  /** nome original -> nome final */
  merge: Record<string, string> | Map<string, string>;
  /** nome final (ou original) de quem usa o app */
  me: string | null;
  unrecognizedLines: number;
  /** para grupos em que só duas pessoas escreveram; com três ou mais, é sempre grupo */
  isGroup?: boolean;
  /** guarda trechos curtos dos sinais; as contagens existem sempre */
  keepExcerpts?: boolean;
  /** guarda uma amostra do texto para a IA */
  sample?: SampleOptions | null;
}

interface Bucket { month: number; a: number; words: Map<string, number>; emojis: Map<string, number> }

function bump(map: Map<string, number>, key: string): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function inTimeOrder(messages: ParsedMessage[]): ParsedMessage[] {
  for (let i = 1; i < messages.length; i++) {
    if (messages[i].ts < messages[i - 1].ts) return messages.slice().sort((x, y) => x.ts - y.ts);
  }
  return messages;
}

export function buildDataset(parsed: ParsedMessage[], opts: BuildOptions): Dataset {
  const merge = opts.merge instanceof Map ? opts.merge : new Map(Object.entries(opts.merge));
  const finalName = (name: string) => merge.get(name) ?? name;

  const participants: Participant[] = [];
  const ids = new Map<string, number>();
  const events: EventRow[] = [];
  const buckets = new Map<string, Bucket>();
  const readMonth = createMonthReader();
  const signals = createSignalReader(opts.keepExcerpts ?? false);
  const sampler = opts.sample ? createSampler(opts.sample) : null;
  let calls = 0;

  for (const m of inTimeOrder(parsed)) {
    if (m.kind === 'call') {
      calls++;
      continue;
    }
    if (m.kind === 'system' || m.author === null) continue;

    const name = finalName(m.author);
    let a = ids.get(name);
    if (a === undefined) {
      a = participants.length;
      ids.set(name, a);
      participants.push({ id: a, name });
    }

    const t = analyzeText(m.text);
    events.push({
      ts: m.ts, a, kind: m.kind,
      words: t.words, chars: t.chars, question: t.question, links: t.links, laugh: t.laugh,
    });

    const month = readMonth(m.ts);
    signals.read(m, a, month, t);
    if (m.text) sampler?.read(m, a);
    if (t.terms.length === 0 && t.emojis.length === 0) continue;
    const key = `${month}:${a}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { month, a, words: new Map(), emojis: new Map() };
      buckets.set(key, bucket);
    }
    for (const w of t.terms) bump(bucket.words, w);
    for (const e of t.emojis) bump(bucket.emojis, e);
  }

  // Limite de tamanho: acima de MAX_WORD_ROWS linhas (mês, pessoa, palavra),
  // descarta as palavras ditas uma única vez naquele mês. Emojis ficam todos.
  let wordRows = 0;
  for (const b of buckets.values()) wordRows += b.words.size;
  const minCount = wordRows > MAX_WORD_ROWS ? 2 : 1;

  const terms: TermCount[] = [];
  const ordered = [...buckets.values()].sort((x, y) => x.month - y.month || x.a - y.a);
  for (const b of ordered) {
    const month = monthLabel(b.month);
    for (const [term, count] of b.words) {
      if (count >= minCount) terms.push({ month, a: b.a, type: 'word', term, count });
    }
    for (const [term, count] of b.emojis) terms.push({ month, a: b.a, type: 'emoji', term, count });
  }

  const me = opts.me === null ? null : (ids.get(opts.me) ?? ids.get(finalName(opts.me)) ?? null);
  return {
    participants, me, events, terms, calls,
    ...signals.finish(),
    sample: sampler?.finish() ?? [],
    isGroup: participants.length > 2 || opts.isGroup === true,
    unrecognizedLines: opts.unrecognizedLines,
  };
}
