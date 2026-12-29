import { describe, expect, it } from 'vitest';
import type { MessageKind, ParsedMessage } from '../types';
import { MAX_WORD_ROWS, buildDataset, decodeDataset, encodeDataset } from './index';

const msg = (ts: number, author: string | null, text = '', kind: MessageKind = 'text'): ParsedMessage => ({
  ts, author, kind, text,
});
const T = Date.UTC(2024, 1, 29, 23, 59, 0);
const opts = { merge: {}, me: null, unrecognizedLines: 0 };

describe('buildDataset', () => {
  it('ignora avisos, conta chamadas e segue a ordem da primeira mensagem válida', () => {
    const d = buildDataset(
      [msg(T, null, 'aviso', 'system'), msg(T, 'Caio', '', 'call'), msg(T, 'Lia', 'oi'), msg(T, 'Caio', 'opa')],
      { ...opts, me: 'Caio', unrecognizedLines: 3 },
    );
    expect(d.participants).toEqual([{ id: 0, name: 'Lia' }, { id: 1, name: 'Caio' }]);
    expect(d).toMatchObject({ me: 1, calls: 1, unrecognizedLines: 3 });
    expect(d.events).toHaveLength(2);
  });
  it('junta nomes, inclusive nomes iguais a propriedades de objeto', () => {
    const list = [msg(T, 'constructor', 'a'), msg(T, 'Lia celular', 'b'), msg(T, 'Lia', 'c'), msg(T, 'toString', 'd')];
    for (const merge of [{ 'Lia celular': 'Lia' }, new Map([['Lia celular', 'Lia']])]) {
      const d = buildDataset(list, { ...opts, merge, me: 'Lia celular' });
      expect(d.participants.map((p) => p.name)).toEqual(['constructor', 'Lia', 'toString']);
      expect(d.me).toBe(1);
    }
    expect(buildDataset(list, { ...opts, merge: { constructor: 'Bia' } }).participants[0].name).toBe('Bia');
    expect(buildDataset(list, { ...opts, me: 'Ninguém' }).me).toBeNull();
  });
  it('ordena por tempo mantendo a ordem do arquivo nos empates', () => {
    const d = buildDataset([msg(T + 1000, 'Lia', 'x'), msg(T, 'Caio', 'um dois'), msg(T, 'Caio', 'um')], opts);
    expect(d.events.map((e) => e.words)).toEqual([2, 1, 1]);
  });
  it('conta termos por mês e pessoa, sem aplicar stopwords', () => {
    const d = buildDataset([msg(T, 'Lia', 'Você você 👍🏽'), msg(T + 60_000, 'Lia', 'você 👍')], opts);
    expect(d.terms).toEqual([
      { month: '2024-02', a: 0, type: 'word', term: 'você', count: 2 },
      { month: '2024-02', a: 0, type: 'emoji', term: '👍', count: 1 },
      { month: '2024-03', a: 0, type: 'word', term: 'você', count: 1 },
      { month: '2024-03', a: 0, type: 'emoji', term: '👍', count: 1 },
    ]);
  });
  it('não guarda o texto', () => {
    const d = buildDataset([msg(T, 'Lia', 'frase secreta inteira')], opts);
    expect(encodeDataset(d)).not.toContain('frase secreta');
  });
  it('só descarta palavras únicas acima do limite', () => {
    const word = (i: number) => 'w' + i.toString(36).replace(/\d/g, (c) => 'àáâãéêíóôú'[Number(c)]) + 'x';
    const make = (n: number) => {
      const list = [msg(T, 'Lia', 'praia praia')];
      for (let i = 0; i < n - 1; i++) list.push(msg(T, 'Lia', word(i)));
      return buildDataset(list, opts).terms.length;
    };
    expect(make(MAX_WORD_ROWS)).toBe(MAX_WORD_ROWS);
    expect(make(MAX_WORD_ROWS + 1)).toBe(1);
  });
});

describe('codec', () => {
  const d = buildDataset(
    [msg(T, 'Lia', 'Oi? https://ex.com 😂'), msg(T + 1000, 'Caio', 'kkkk "boa"'), msg(T + 90_000, 'Lia', '', 'deleted')],
    { ...opts, me: 'Lia', unrecognizedLines: 2 },
  );
  it('ida e volta', () => {
    expect(decodeDataset(encodeDataset(d))).toEqual(d);
    const empty = buildDataset([], opts);
    expect(decodeDataset(encodeDataset(empty))).toEqual(empty);
    const ms = buildDataset([msg(T + 7, 'Lia', 'oi')], opts);
    expect(decodeDataset(encodeDataset(ms))).toEqual(ms);
  });
  it('recusa versão desconhecida e dados quebrados', () => {
    const change = (patch: object) => JSON.stringify({ ...JSON.parse(encodeDataset(d)), ...patch });
    expect(() => decodeDataset(change({ v: 2 }))).toThrow(/Versão/);
    for (const patch of [{ a: [0, 1] }, { a: [0, 1, 9] }, { k: [0, 0, 99] }, { me: 5 }, { p: null }, { w: ['1', 1, 1] },
      { terms: [['2024-13', 0, 0, ['x'], [1]]] }, { terms: [['2024-01', 0, 0, ['x'], []]] }, { t: [5, -1, 0] }]) {
      expect(() => decodeDataset(change(patch))).toThrow(/inválidos/);
    }
    expect(() => decodeDataset('{')).toThrow(/inválidos/);
    expect(() => decodeDataset('null')).toThrow(/inválidos/);
  });
});
