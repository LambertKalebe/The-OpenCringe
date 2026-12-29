import { describe, expect, it } from 'vitest';
import { buildDataset } from '@/core/dataset';
import { DEFAULT_SETTINGS } from '@/store/settings';
import { csvCell } from './csv';
import { readBackup, writeBackup } from './format';

const dataset = buildDataset(
  [{ ts: 0, author: 'Ana', kind: 'text', text: 'te amo' }, { ts: 60_000, author: 'Bia', kind: 'text', text: 'oi' }],
  { merge: {}, me: 'Ana', unrecognizedLines: 0, keepExcerpts: true },
);
const report = { createdAt: 5, task: 'ask' as const, question: 'oi?', model: 'm', text: 'resposta' };

describe('backup', () => {
  it('ida e volta, sem levar bloqueio nem widget', () => {
    const settings = { ...DEFAULT_SETTINGS, lock: true, widgetAnalysis: 3, language: 'en' as const, disabledRules: ['cold' as const] };
    const back = readBackup(writeBackup({ settings, items: [{ title: 'Ana', createdAt: 1, updatedAt: 2, dataset, reports: [report] }] }));
    expect(back.items).toEqual([{ title: 'Ana', createdAt: 1, updatedAt: 2, dataset, reports: [report] }]);
    expect(back.settings).toMatchObject({ lock: false, widgetAnalysis: null, language: 'en', disabledRules: ['cold'] });
  });
  it('recusa outros arquivos e dados estragados', () => {
    const good = JSON.parse(writeBackup({ settings: DEFAULT_SETTINGS, items: [{ title: 'x', createdAt: 1, updatedAt: 2, dataset, reports: [] }] }));
    for (const bad of ['{}', 'texto', JSON.stringify({ ...good, app: 'x' }), JSON.stringify({ ...good, items: [{ title: 'x', data: '{}' }] })]) {
      expect(() => readBackup(bad)).toThrow();
    }
  });
});

it('CSV neutraliza fórmulas e aspas', () => {
  expect([csvCell('=1+1'), csvCell('a,"b"'), csvCell(null), csvCell(0.123456)]).toEqual(["'=1+1", '"a,""b"""', '', '0.1235']);
});
