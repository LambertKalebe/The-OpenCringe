import { afterAll, describe, expect, it } from 'vitest';

import { ALL_RULES, foldText, readMarks } from '@/core/signals';

import { en } from './en';
import { formatDate, formatDecimal, formatInt, formatMinutes, formatMonthLong, setFormatLanguage } from './format';
import { ptBR } from './pt-BR';

afterAll(() => setFormatLanguage('pt'));

describe('textos dos sinais', () => {
  const cases = [ptBR, en].flatMap((t) => ALL_RULES.flatMap((rule) => [...t.signals.rules[rule].how.matchAll(/“(.+?)”/g)].map((m) => [rule, m[1]] as const)));
  it.each(cases)('%s reconhece o próprio exemplo “%s”', (rule, example) => {
    expect(readMarks(foldText(example), example.split(' ').length)).toContain(rule);
  });
});

it('os dois idiomas têm as mesmas chaves', () => {
  const keys = (o: object, path = ''): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v !== null ? keys(v, `${path}${k}.`) : [`${path}${k}`]));
  expect(keys(en).sort()).toEqual(keys(ptBR).sort());
});

it('formata nos dois idiomas', () => {
  const ts = Date.UTC(2026, 11, 29);
  setFormatLanguage('en');
  expect([formatInt(12345), formatDecimal(2.5), formatDate(ts), formatMonthLong('2026-03'), formatMinutes(3000), formatMinutes(0.4)])
    .toEqual(['12,345', '2.5', 'Dec 29, 2026', 'March 2026', '2 days and 2 h', 'under 1 min']);
  setFormatLanguage('pt');
  expect([formatInt(12345), formatDecimal(2.5), formatDate(ts), formatMonthLong('2026-03'), formatMinutes(3000)])
    .toEqual(['12.345', '2,5', '29/12/2026', 'março de 2026', '2 dias e 2 h']);
});
