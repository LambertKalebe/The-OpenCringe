import type { Dataset, EventRow, TermCount } from '../types';

export const DATASET_VERSION = 1;

type Kind = EventRow['kind'];
// A ordem faz parte do formato salvo: só acrescente no fim.
const KINDS: readonly Kind[] = [
  'text', 'image', 'video', 'audio', 'sticker', 'gif', 'document', 'contact', 'location', 'poll', 'media', 'deleted',
];

/** [mês, pessoa, tipo (0 palavra, 1 emoji), termos, contagens] */
type TermGroup = [string, number, 0 | 1, string[], number[]];

interface Encoded {
  v: number;
  p: [number, string][];
  me: number | null;
  /** 1 = grupo; ausente nas análises salvas antes de este campo existir */
  g?: 0 | 1;
  calls: number;
  bad: number;
  /** unidade dos horários em ms */
  u: number;
  /** horários: o primeiro inteiro, os demais como diferença */
  t: number[];
  a: number[];
  k: number[];
  w: number[];
  c: number[];
  l: number[];
  /** 1 = pergunta, 2 = risada */
  f: number[];
  terms: TermGroup[];
}

export function encodeDataset(d: Dataset): string {
  const u = d.events.every((e) => e.ts % 1000 === 0) ? 1000 : 1;
  const out: Encoded = {
    v: DATASET_VERSION,
    p: d.participants.map((p) => [p.id, p.name]),
    me: d.me, g: d.isGroup ? 1 : 0, calls: d.calls, bad: d.unrecognizedLines,
    u, t: [], a: [], k: [], w: [], c: [], l: [], f: [], terms: [],
  };
  let prev = 0;
  for (const e of d.events) {
    const t = e.ts / u;
    out.t.push(t - prev);
    prev = t;
    out.a.push(e.a);
    out.k.push(KINDS.indexOf(e.kind));
    out.w.push(e.words);
    out.c.push(e.chars);
    out.l.push(e.links);
    out.f.push((e.question ? 1 : 0) | (e.laugh ? 2 : 0));
  }
  let group: TermGroup | null = null;
  for (const t of d.terms) {
    const type = t.type === 'word' ? 0 : 1;
    if (!group || group[0] !== t.month || group[1] !== t.a || group[2] !== type) {
      group = [t.month, t.a, type, [], []];
      out.terms.push(group);
    }
    group[3].push(t.term);
    group[4].push(t.count);
  }
  return JSON.stringify(out);
}

function fail(what: string): never {
  throw new Error(`Dados salvos inválidos: ${what}`);
}

function isInt(v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): v is number {
  return Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
}

function intColumn(v: unknown, name: string, length: number, min: number, max?: number): number[] {
  if (!Array.isArray(v) || v.length !== length) fail(name);
  for (const x of v) if (!isInt(x, min, max)) fail(name);
  return v;
}

export function decodeDataset(s: string): Dataset {
  let raw: unknown;
  try {
    raw = JSON.parse(s);
  } catch {
    fail('JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) fail('formato');
  const o = raw as Record<string, unknown>;
  if (o.v !== DATASET_VERSION) throw new Error(`Versão de dados desconhecida: ${String(o.v)}`);

  if (!Array.isArray(o.p)) fail('participantes');
  const participants = (o.p as unknown[]).map((p) => {
    if (!Array.isArray(p) || !isInt(p[0], 0) || typeof p[1] !== 'string') fail('participantes');
    return { id: p[0], name: p[1] };
  });
  const lastPerson = participants.length - 1;
  if (o.me !== null && !isInt(o.me, 0, lastPerson)) fail('me');
  if (o.g !== undefined && o.g !== 0 && o.g !== 1) fail('grupo');
  if (!isInt(o.calls, 0)) fail('calls');
  if (!isInt(o.bad, 0)) fail('unrecognizedLines');
  if (o.u !== 1 && o.u !== 1000) fail('unidade');
  if (!Array.isArray(o.t)) fail('horários');

  const n = o.t.length;
  const t = intColumn(o.t, 'horários', n, Number.MIN_SAFE_INTEGER);
  const a = intColumn(o.a, 'autores', n, 0, lastPerson);
  const k = intColumn(o.k, 'tipos', n, 0, KINDS.length - 1);
  const w = intColumn(o.w, 'palavras', n, 0);
  const c = intColumn(o.c, 'caracteres', n, 0);
  const l = intColumn(o.l, 'links', n, 0);
  const f = intColumn(o.f, 'marcas', n, 0, 3);

  const events: EventRow[] = [];
  let time = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0 && t[i] < 0) fail('horários fora de ordem');
    time += t[i];
    events.push({
      ts: time * o.u, a: a[i], kind: KINDS[k[i]], words: w[i], chars: c[i],
      question: (f[i] & 1) !== 0, links: l[i], laugh: (f[i] & 2) !== 0,
    });
  }

  if (!Array.isArray(o.terms)) fail('termos');
  const terms: TermCount[] = [];
  for (const g of o.terms as unknown[]) {
    if (!Array.isArray(g) || g.length !== 5) fail('termos');
    const [month, person, type, names, counts] = g as unknown[];
    if (typeof month !== 'string' || !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) fail('termos');
    if (!isInt(person, 0, lastPerson) || (type !== 0 && type !== 1) || !Array.isArray(names)) fail('termos');
    const col = intColumn(counts, 'termos', names.length, 1);
    for (let i = 0; i < names.length; i++) {
      const term: unknown = names[i];
      if (typeof term !== 'string') fail('termos');
      terms.push({ month, a: person, type: type === 0 ? 'word' : 'emoji', term, count: col[i] });
    }
  }

  return {
    participants, me: o.me as number | null, isGroup: participants.length > 2 || o.g === 1, events, terms,
    calls: o.calls, unrecognizedLines: o.bad,
  };
}
