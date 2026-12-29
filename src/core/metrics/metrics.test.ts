import { describe, expect, it } from 'vitest';
import { buildDataset, decodeDataset, encodeDataset } from '../dataset';
import { DEFAULT_CRITERIA, type Criteria, type Dataset, type MessageKind, type ParsedMessage, type Period } from '../types';
import { bandOf, computeMetrics, isValidCriteria, listMonths, normaliseWeights } from './index';
import { scoreInterest, scoreSpeed } from './interest';
import { topTerms } from './rank';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);
const msg = (ts: number, author: string | null, text = '', kind: MessageKind = 'text'): ParsedMessage => ({
  ts, author, kind, text,
});
const build = (list: ParsedMessage[]) => buildDataset(list, { merge: {}, me: null, unrecognizedLines: 0 });
const run = (d: Dataset, period: Period | null = null, criteria: Criteria = DEFAULT_CRITERIA) =>
  computeMetrics(d, { criteria, stopwords: { added: [], removed: [] }, period });

/*
 * Conversa inventada (silêncio 6 h, dupla 60 min). 26/02/2024 é segunda.
 *
 *  #  quando       quem  palavras chars
 *  1  seg 26 10:00 Lia   3  13  pergunta     conversa 1: início da Lia
 *  2  seg 26 10:10 Caio  3  13  risada       resposta em 10 min
 *  3  seg 26 10:12 Caio  2   7  pergunta     2 min depois: não é dupla
 *  4  seg 26 11:30 Caio  0   2               78 min depois: dupla
 *  5  seg 26 11:40 Lia   3  17  foto         resposta em 90 min (desde a 2); fim da Lia
 *  6  ter 27 02:00 Lia   4  23  pergunta     conversa 2: início da Lia; madrugada; fim da Lia
 *  7  ter 27 09:00 Lia   1  26  link         conversa 3: início da Lia; a pergunta 6 ficou sem resposta
 *  8  ter 27 09:30 Caio  0   0  áudio        resposta em 30 min
 *  9  ter 27 09:35 Lia   3  19  pergunta     resposta em 5 min; fim da Lia
 * 10  qui 29 09:35 Caio  1   4               conversa 4: resposta tardia, 2880 min; fim do Caio
 * 11  sex 01 12:00 Caio  0   0  apagada      conversa 5: início do Caio; fim do Caio
 */
const story = build([
  msg(at(2024, 2, 26, 9), null, 'aviso', 'system'),
  msg(at(2024, 2, 26, 10, 0), 'Lia', 'Oi, tudo bem?'),
  msg(at(2024, 2, 26, 10, 10), 'Caio', 'Tudo sim kkkk'),
  msg(at(2024, 2, 26, 10, 12), 'Caio', 'E você?'),
  msg(at(2024, 2, 26, 11, 30), 'Caio', '😂😂'),
  msg(at(2024, 2, 26, 11, 40), 'Lia', 'praia linda praia', 'image'),
  msg(at(2024, 2, 27, 2, 0), 'Lia', 'Vamos ao cinema quinta?'),
  msg(at(2024, 2, 27, 5, 0), 'Caio', '', 'call'),
  msg(at(2024, 2, 27, 9, 0), 'Lia', 'https://ex.com/?a=1 cinema'),
  msg(at(2024, 2, 27, 9, 30), 'Caio', '', 'audio'),
  msg(at(2024, 2, 27, 9, 35), 'Lia', 'Topa cinema amanhã?'),
  msg(at(2024, 2, 29, 9, 35), 'Caio', 'Topo'),
  msg(at(2024, 3, 1, 12, 0), 'Caio', '', 'deleted'),
]);

const kinds = (k: object) => ({
  text: 0, image: 0, video: 0, audio: 0, sticker: 0, gif: 0, document: 0, contact: 0, location: 0, poll: 0,
  media: 0, deleted: 0, ...k,
});

describe('conversa contada à mão', () => {
  const m = run(story);
  const missing = [
    { what: 'days', have: 5, need: 14 },
    { what: 'conversations', have: 5, need: 10 },
    { what: 'messages', have: 5, need: 20 }, // Lia tem 5, Caio 6
    { what: 'replies', have: 2, need: 10 }, // Lia tem 2, Caio 3
  ];

  it('geral', () => {
    const heatmap = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
    heatmap[1][10] = 3; // 1, 2, 3
    heatmap[1][11] = 2; // 4, 5
    heatmap[2][2] = 1; // 6
    heatmap[2][9] = 3; // 7, 8, 9
    heatmap[4][9] = 1; // 10
    heatmap[5][12] = 1; // 11
    const { people, ...rest } = m;
    expect(people).toHaveLength(2);
    expect(rest).toEqual({
      isGroup: false,
      range: { from: at(2024, 2, 26, 10), to: at(2024, 3, 1, 12) },
      days: 5, // 26, 27, 28, 29/02 e 01/03
      activeDays: 4, // dia 28 vazio
      total: 11,
      conversations: 5,
      heatmap,
      monthly: [{ month: '2024-02', counts: [5, 5] }, { month: '2024-03', counts: [0, 1] }],
      streak: { days: 2, from: at(2024, 2, 26), to: at(2024, 2, 27) }, // no dia 29 só o Caio escreveu
      busiestDay: { day: at(2024, 2, 26), count: 5 },
      longestSilence: { from: at(2024, 2, 27, 9, 35), to: at(2024, 2, 29, 9, 35) },
    });
  });

  it('Lia', () => {
    expect(m.people[0]).toEqual({
      id: 0, name: 'Lia',
      messages: 5, share: 5 / 11,
      kinds: kinds({ text: 4, image: 1 }),
      withLinks: 1,
      words: 14, // 3 + 3 + 4 + 1 + 3
      longest: { ts: at(2024, 2, 27, 9), chars: 26, words: 1 },
      starts: 3, startShare: 0.75, // 1, 6, 7
      lateReplies: 0,
      replyMedianMinutes: 47.5, repliesMeasured: 2, // 90 e 5
      doubles: 0,
      unanswered: 1, // 6
      ends: 3, // 5, 6, 9
      nightShare: 0.2, // 6
      laughs: 0,
      turns: 5, questionTurns: 3, questionShare: 0.6, // [1] [5] [6] [7] [9]
      medianWordsPerTurn: 3, // 1 3 3 3 4
      weekShare: 1,
      topWords: [
        { term: 'cinema', count: 3 }, { term: 'praia', count: 2 }, { term: 'linda', count: 1 },
        { term: 'quinta', count: 1 }, { term: 'topa', count: 1 },
      ],
      topEmojis: [],
      interest: { status: 'insufficient', missing },
    });
  });

  it('Caio', () => {
    expect(m.people[1]).toEqual({
      id: 1, name: 'Caio',
      messages: 6, share: 6 / 11,
      kinds: kinds({ text: 4, audio: 1, deleted: 1 }),
      withLinks: 0,
      words: 6, // 3 + 2 + 0 + 0 + 1 + 0
      longest: { ts: at(2024, 2, 26, 10, 10), chars: 13, words: 3 },
      starts: 1, startShare: 0.25, // 11
      lateReplies: 1, // 10
      replyMedianMinutes: 30, repliesMeasured: 3, // 10, 30, 2880
      doubles: 1, // 4
      unanswered: 0,
      ends: 2, // 10, 11
      nightShare: 0,
      laughs: 1, // 2
      turns: 4, questionTurns: 1, questionShare: 0.25, // [2 3 4] [8] [10] [11]
      medianWordsPerTurn: 3, // 1 e 5; turnos sem palavras ficam fora
      weekShare: 1,
      topWords: [{ term: 'topo', count: 1 }],
      topEmojis: [{ term: '😂', count: 2 }],
      interest: { status: 'insufficient', missing },
    });
  });

  it('muda com os critérios', () => {
    // Silêncio de 24 h: 1 a 9 viram uma conversa; depois 10 e 11.
    const wide = run(story, null, { ...DEFAULT_CRITERIA, silenceHours: 24 });
    expect(wide.conversations).toBe(3);
    expect(wide.people[0]).toMatchObject({ starts: 1, unanswered: 0, doubles: 2 }); // 5->6 e 6->7
    // Dupla a partir de 78 min inclui a 4; a partir de 79 não.
    const doubles = (doubleMinutes: number) => run(story, null, { ...DEFAULT_CRITERIA, doubleMinutes }).people[1].doubles;
    expect([doubles(78), doubles(79)]).toEqual([1, 0]);
  });

  it('stopwords mudam sem reimportar', () => {
    const m2 = computeMetrics(story, {
      criteria: DEFAULT_CRITERIA, period: null, stopwords: { added: ['Cinema'], removed: ['tudo'] },
    });
    expect(m2.people[0].topWords.map((w) => w.term)).toEqual(['praia', 'linda', 'quinta', 'topa', 'tudo']);
  });

  it('período de um mês', () => {
    const mar = run(story, { from: '2024-03', to: '2024-12' });
    expect(mar).toMatchObject({ total: 1, conversations: 1, days: 1, longestSilence: null, streak: null });
    expect(mar.monthly).toEqual([{ month: '2024-03', counts: [0, 1] }]);
    expect(mar.people[0]).toMatchObject({ messages: 0, share: 0, turns: 0, weekShare: 0, longest: null, topWords: [] });
    const none = run(story, { from: '2025-01', to: '2025-02' });
    expect(none).toMatchObject({ range: null, days: 0, total: 0, conversations: 0, monthly: [], busiestDay: null });
  });
});

describe('bordas', () => {
  it('vazio', () => {
    const d = build([]);
    expect(listMonths(d)).toEqual([]);
    expect(run(d)).toMatchObject({ isGroup: false, range: null, total: 0, people: [], monthly: [], streak: null });
  });

  it('uma pessoa só', () => {
    const list = Array.from({ length: 40 }, (_, i) => msg(at(2024, 1, 1) + i * DAY, 'Lia', 'oi?'));
    const [p] = run(build(list)).people;
    expect(p).toMatchObject({ share: 1, starts: 40, unanswered: 39, doubles: 0, replyMedianMinutes: null });
    expect(p.interest).toEqual({
      status: 'insufficient',
      missing: [{ what: 'messages', have: 0, need: 20 }, { what: 'replies', have: 0, need: 10 }],
    });
  });

  it('grupo: sem dupla, sem resposta tardia, sem interesse, mesmo se o período só tem dois', () => {
    const d = build([
      msg(at(2024, 1, 1, 10), 'Lia', 'vamos?'),
      msg(at(2024, 1, 1, 10, 5), 'Caio', 'sim'),
      msg(at(2024, 1, 1, 10, 9), 'Noel', 'onde?'),
      msg(at(2024, 2, 1, 10), 'Lia', 'oi'),
      msg(at(2024, 2, 1, 12), 'Lia', 'oi'),
      msg(at(2024, 2, 1, 12, 1), 'Caio', 'oi'),
    ]);
    const m = run(d);
    expect(m.isGroup).toBe(true);
    expect(m.people.map((p) => [p.starts, p.lateReplies, p.doubles, p.unanswered, p.interest, p.replyMedianMinutes])).toEqual([
      [2, 0, null, null, null, null], [0, 0, null, null, null, 63], [0, 0, null, null, null, 4],
    ]);
    expect(run(d, { from: '2024-02', to: '2024-02' }).isGroup).toBe(true);
  });

  it('corte do período não cria início nem perde resposta', () => {
    // 31/01 23:50 -> 01/02 00:10: a mesma conversa atravessa o mês.
    const d = build([
      msg(at(2024, 1, 31, 23, 50), 'Lia', 'oi tudo?'),
      msg(at(2024, 2, 1, 0, 10), 'Caio', 'sim'),
    ]);
    const jan = run(d, { from: '2024-01', to: '2024-01' });
    const feb = run(d, { from: '2024-02', to: '2024-02' });
    expect(jan).toMatchObject({ conversations: 1, people: [{ starts: 1, turns: 1, ends: 0 }, { starts: 0, repliesMeasured: 0 }] });
    expect(feb).toMatchObject({
      conversations: 0,
      people: [{ starts: 0, startShare: 0, turns: 0 }, { starts: 0, repliesMeasured: 1, replyMedianMinutes: 20, ends: 1 }],
    });
  });

  it('silêncio exato separa a conversa', () => {
    const conv = (gap: number) => run(build([msg(0, 'Lia', 'a'), msg(gap, 'Caio', 'b')])).conversations;
    expect([conv(6 * HOUR - 1000), conv(6 * HOUR)]).toEqual([1, 2]);
  });

  it('meses, dia bissexto e semanas', () => {
    const d = build([
      msg(at(2023, 12, 31, 23, 59), 'Lia', 'a'), // domingo
      msg(at(2024, 1, 1, 0, 0), 'Caio', 'b'), // segunda: outra semana
      msg(at(2024, 2, 29, 4, 59), 'Lia', 'c'),
      msg(at(2024, 3, 1, 5, 0), 'Lia', 'd'),
    ]);
    expect(listMonths(d)).toEqual(['2023-12', '2024-01', '2024-02', '2024-03']);
    const m = run(d);
    expect(m.days).toBe(62); // 1 + 31 + 29 + 1
    expect(m.people[0].nightShare).toBeCloseTo(1 / 3); // 4:59 sim, 5:00 não
    // Semanas de 25/12 a 26/02: 10. Lia em 2, Caio em 1.
    expect(m.people.map((p) => p.weekShare)).toEqual([0.2, 0.1]);
    expect(run(d, { from: '2024-02', to: '2024-02' }).total).toBe(1);
  });

  it('sequência atravessa 29/02', () => {
    const list = [28, 29, 30].flatMap((day) => [
      msg(at(2024, 2, day, 10), 'Lia', 'a'), msg(at(2024, 2, day, 11), 'Caio', 'b'),
    ]);
    expect(run(build(list)).streak).toEqual({ days: 3, from: at(2024, 2, 28), to: at(2024, 3, 1) });
  });
});

describe('interesse', () => {
  const example = { startShare: 0.45, replyMedianMinutes: 10, weekShare: 0.9, medianWordsPerTurn: 8, questionShare: 0.15 };
  it('exemplo documentado dá 74', () => {
    const r = scoreInterest(example, DEFAULT_CRITERIA.weights);
    expect(r).toMatchObject({ score: 74, band: 'presente' });
    expect(r.signals.map((s) => Math.round(s.score))).toEqual([75, 69, 90, 72, 60]);
  });
  it('limites', () => {
    expect([scoreSpeed(0), scoreSpeed(2), scoreSpeed(5000)]).toEqual([100, 100, 0]);
    expect(scoreSpeed(360)).toBeCloseTo(0);
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(bandOf)).toEqual([
      'distante', 'distante', 'morno', 'morno', 'presente', 'presente', 'muito-presente', 'muito-presente',
    ]);
    const max = { startShare: 1, replyMedianMinutes: 0, weekShare: 1, medianWordsPerTurn: 90, questionShare: 1 };
    expect(scoreInterest(max, DEFAULT_CRITERIA.weights).score).toBe(100);
  });
  it('sai com dados suficientes e usa os pesos', () => {
    // 20 dias: Lia abre às 10:00 com 8 palavras, Caio responde às 10:10.
    const list = Array.from({ length: 20 }, (_, i) => at(2024, 1, 1, 10) + i * DAY).flatMap((t) => [
      msg(t, 'Lia', 'um dois três quatro cinco seis sete oito'),
      msg(t + 10 * MIN, 'Caio', 'certo'),
      msg(t + 12 * MIN, 'Lia', 'ok'),
    ]);
    const d = build(list);
    const only = { initiative: 100, speed: 0, consistency: 0, length: 0, questions: 0 };
    const [lia, caio] = run(d, null, { ...DEFAULT_CRITERIA, weights: only }).people;
    expect(lia.interest).toMatchObject({ status: 'ok', score: 100 });
    expect(caio.interest).toMatchObject({ status: 'ok', score: 0, band: 'distante' });
    const nine = list.slice(0, 27); // 9 dias
    expect(run(build(nine)).people[1].interest).toMatchObject({
      missing: [{ what: 'days', have: 9 }, { what: 'conversations', have: 9 }, { what: 'messages', have: 9 }, { what: 'replies', have: 9 }],
    });
  });
});

describe('critérios', () => {
  const c = (p: Partial<Criteria>) => isValidCriteria({ ...DEFAULT_CRITERIA, ...p });
  it('valida limites', () => {
    expect(c({})).toBe(true);
    expect([c({ silenceHours: 2 }), c({ silenceHours: 24 }), c({ silenceHours: 1 }), c({ silenceHours: 25 })]).toEqual([true, true, false, false]);
    expect([c({ doubleMinutes: 15 }), c({ doubleMinutes: 14 }), c({ doubleMinutes: 359 }), c({ doubleMinutes: 360 })]).toEqual([true, false, true, false]);
    expect(c({ silenceHours: NaN })).toBe(false);
    expect(c({ weights: { ...DEFAULT_CRITERIA.weights, speed: 26 } })).toBe(false);
    expect(c({ weights: { initiative: -10, speed: 60, consistency: 20, length: 15, questions: 15 } })).toBe(false);
  });
  it('normaliza pesos para 100', () => {
    const third = normaliseWeights({ initiative: 1, speed: 1, consistency: 1, length: 0, questions: 0 });
    expect(third).toEqual({ initiative: 34, speed: 33, consistency: 33, length: 0, questions: 0 });
    expect(normaliseWeights({ initiative: 0, speed: 0, consistency: 0, length: 0, questions: 0 })).toEqual(DEFAULT_CRITERIA.weights);
  });
});

it('empates de termos em ordem alfabética, com acento no lugar certo', () => {
  const m = new Map([['zebra', 1], ['água', 1], ['bola', 1], ['mar', 2]]);
  expect(topTerms(m, 3).map((x) => x.term)).toEqual(['mar', 'água', 'bola']);
});

it('100 mil mensagens', () => {
  const vocab = Array.from({ length: 3000 }, (_, i) => 'palavra' + String.fromCharCode(97 + (i % 26), 97 + ((i / 26) % 26), 97 + ((i / 676) % 26)));
  let seed = 7;
  const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  let ts = at(2021, 1, 1);
  const list: ParsedMessage[] = [];
  for (let i = 0; i < 100_000; i++) {
    ts += rnd(100) < 5 ? rnd(20) * HOUR : rnd(10) * MIN;
    const text = Array.from({ length: 1 + rnd(12) }, () => vocab[rnd(3000)]).join(' ') + (rnd(8) === 0 ? '? 😂' : '');
    list.push(msg(ts, rnd(2) ? 'Lia' : 'Caio', text));
  }
  const t0 = performance.now();
  const d = build(list);
  const t1 = performance.now();
  const m = run(d);
  const t2 = performance.now();
  console.log(`buildDataset ${(t1 - t0).toFixed(0)} ms, computeMetrics ${(t2 - t1).toFixed(0)} ms, termos ${d.terms.length}`);
  expect(m.total).toBe(100_000);
  expect(t2 - t1).toBeLessThan(1000);
});

it('grupo em que só duas pessoas escreveram não tem índice de interesse', () => {
  const list: ParsedMessage[] = ['Ana', 'Beto'].map((author, i) => ({ ts: Date.UTC(2024, 0, 1, 10, i), author, kind: 'text', text: 'oi?' }));
  const dataset = decodeDataset(encodeDataset(buildDataset(list, { merge: {}, me: null, unrecognizedLines: 0, isGroup: true })));
  const m = computeMetrics(dataset, { criteria: DEFAULT_CRITERIA, stopwords: { added: [], removed: [] }, period: null });
  expect(m.isGroup).toBe(true);
  expect(m.people.map((p) => [p.interest, p.doubles, p.unanswered])).toEqual([[null, null, null], [null, null, null]]);
});

it('abre análises salvas antes do campo de grupo', () => {
  const saved = JSON.parse(encodeDataset(build([{ ts: 0, author: 'Ana', kind: 'text', text: 'oi' }])));
  delete saved.g;
  expect(decodeDataset(JSON.stringify(saved)).isGroup).toBe(false);
});
