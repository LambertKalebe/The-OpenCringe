import { describe, expect, it } from 'vitest';
import { buildDataset, decodeDataset, encodeDataset } from '../dataset';
import type { MarkKey, ParsedMessage } from '../types';
import { analyzeText } from '../text';
import { EXCERPTS_PER_RULE, foldText, readMarks } from './index';
import { createSampler } from './sample';

const marks = (text: string) => readMarks(text, analyzeText(text).words);

describe('sinais no texto', () => {
  it.each<[MarkKey, string[]]>([
    ['control', ['Com quem você tava??', 'me manda sua localização agora', 'não quero que vc saia com ela', 'who were you with last night']],
    ['guilt', ['depois de tudo que eu fiz por você', 'A culpa é sua', 'Se você me amasse não fazia isso', "it's all your fault"]],
    ['belittle', ['você é muito burra', 'cala a boca', 'ninguém vai te querer', "you're so stupid"]],
    ['dismiss', ['você tá exagerando', 'para de drama', 'isso é coisa da sua cabeça', "you're overreacting"]],
    ['threat', ['você vai se arrepender', 'se você sair com ele acabou', 'this is your last chance']],
    ['cold', ['tanto faz', 'faz o que você quiser', 'me deixa em paz', 'whatever']],
    ['excuse', ['só vi agora', 'esqueci de te responder', 'desculpa a demora', 'sorry for the late reply']],
    ['support', ['conta comigo', 'vai dar tudo certo', 'tô aqui pra tudo que precisar', "i'm here for you"]],
    ['care', ['chegou bem?', 'já comeu?', 'se cuida', 'did you get home safe?']],
    ['repair', ['desculpa', 'foi mal', 'você tem razão', "I'm so sorry"]],
    ['gratitude', ['obrigada!', 'vlw', 'thanks']],
    ['affection', ['te amo', 'tô com saudade', 'gosto muito de você', 'love you']],
    ['plans', ['bora marcar', 'que tal sábado?', 'vamos jantar hoje', "let's go tomorrow"]],
    ['praise', ['você é incrível', 'parabéns!!', 'arrasou', "you're amazing"]],
    ['dry', ['ok', 'Tá', 'hm', 'blz']],
    ['shout', ['CADÊ VOCÊ AGORA']],
    ['greeting', ['Bom dia!', 'oii tudo bem?', 'good morning']],
    ['swear', ['que merda']],
  ])('%s', (mark, texts) => {
    for (const text of texts) expect(marks(text), text).toContain(mark);
  });

  it.each([
    ['desculpa a demora', 'repair'], ['ok?', 'dry'], ['KKKKKKKKK HAHAHA', 'shout'], ['ela disse que te viu ontem', 'control'],
    ['vou te matar de rir', 'threat'], ['o ônibus tá louco', 'dismiss'], ['bora', 'plans'], ['obrigação', 'gratitude'], ['camelo', 'affection'],
    ['ele chegou bem cansado do valeu a pena', 'threat'], ['o amigo me contou tudo', 'belittle'],
  ] as [string, MarkKey][])('%s não é %s', (text, mark) => {
    expect(marks(text)).not.toContain(mark);
  });

  it('tira acentos sem mexer no resto', () => {
    expect(foldText('  NÃO é  você, coração’s ')).toBe("nao e voce, coracao's");
  });
});

const chat = (count: number, text = 'te amo muito'): ParsedMessage[] =>
  Array.from({ length: count }, (_, i) => ({ ts: Date.UTC(2024, 0, 1) + i * 3_600_000, author: i % 2 ? 'Bia' : 'Ana', kind: 'text', text }));
const base = { merge: {}, me: null, unrecognizedLines: 0 };

describe('o que fica guardado', () => {
  it('sem pedir, não guarda nenhum texto', () => {
    const d = buildDataset(chat(50, 'te amo segredo total'), base);
    expect(d.excerpts).toEqual([]);
    expect(d.sample).toEqual([]);
    expect(encodeDataset(d)).not.toContain('te amo segredo');
    expect(d.marks?.find((m) => m.mark === 'affection' && m.a === 0)?.count).toBe(25);
  });

  it('limita os trechos e os espalha pela conversa', () => {
    const d = buildDataset(chat(2000), { ...base, keepExcerpts: true });
    const mine = d.excerpts.filter((e) => e.a === 0);
    expect(mine.length).toBe(EXCERPTS_PER_RULE);
    expect(mine[mine.length - 1].ts - mine[0].ts).toBeGreaterThan(60 * 86_400_000);
  });

  it('ida e volta com sinais, trechos e amostra', () => {
    const list = chat(30);
    list[0].edited = true;
    const d = buildDataset(list, { ...base, keepExcerpts: true, sample: { maxChars: 1000 } });
    expect(d.marks?.some((m) => m.mark === 'edited')).toBe(true);
    expect(decodeDataset(encodeDataset(d))).toEqual(d);
  });

  it('lê uma análise da versão 1', () => {
    const { m: _m, x: _x, s: _s, ...old } = JSON.parse(encodeDataset(buildDataset(chat(4), base)));
    const d = decodeDataset(JSON.stringify({ ...old, v: 1 }));
    expect(d.marks).toBeNull();
    expect(d.events).toHaveLength(4);
  });
});

describe('amostra', () => {
  const sample = (count: number, maxChars: number) => {
    const s = createSampler({ maxChars });
    for (const m of chat(count, 'mensagem de teste')) s.read(m, 0);
    return s.finish();
  };
  it('conversa curta entra inteira', () => expect(sample(20, 10_000)).toHaveLength(20));
  it('respeita o limite, vai até o fim e mantém a ordem', () => {
    const lines = sample(30_000, 10_000);
    expect(lines.reduce((n, l) => n + l.text.length, 0)).toBeLessThanOrEqual(10_500);
    expect(lines[0].ts).toBe(Date.UTC(2024, 0, 1));
    expect(lines[lines.length - 1].ts).toBe(Date.UTC(2024, 0, 1) + 29_999 * 3_600_000);
    expect(lines.every((l, i) => i === 0 || l.ts > lines[i - 1].ts)).toBe(true);
  });
});
