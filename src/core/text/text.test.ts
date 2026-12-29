import { describe, expect, it } from 'vitest';
import { analyzeText, buildStopwords, isLaugh, splitEmojis } from './index';

describe('analyzeText', () => {
  it('conta palavras, números e caracteres', () => {
    const t = analyzeText('  Guarda-chuva às 10:30, pão d’água 25  ');
    expect(t.words).toBe(6);
    expect(t.chars).toBe(36);
    expect(t.terms).toEqual(['guarda-chuva', 'às', 'pão', "d'água"]);
  });
  it('mantém acentos, junta formas decompostas e ignora palavras de uma letra', () => {
    expect(analyzeText('É a MANHA\u0303 e').terms).toEqual(['manhã']);
  });
  it('conta code points, não unidades UTF-16', () => {
    expect(analyzeText('😂a').chars).toBe(2);
    expect(analyzeText('').chars).toBe(0);
  });
  it('tira links das palavras e das perguntas', () => {
    expect(analyzeText('https://ex.com/a?b=1 olha')).toMatchObject({ links: 1, question: false, words: 1 });
    expect(analyzeText('viu https://ex.com/a?')).toMatchObject({ links: 1, question: true, words: 1 });
    expect(analyzeText('www.ex.com e loja.com.br/x?y=2')).toMatchObject({ links: 2, question: false, words: 1 });
    expect(analyzeText('youtu.be/abc wa.me/55')).toMatchObject({ links: 2, words: 0 });
    expect(analyzeText('fui.depois volto... ok')).toMatchObject({ links: 0, words: 4 });
  });
  it('e-mail é uma palavra, não link nem termo', () => {
    expect(analyzeText('manda pra lia.x@ex.com.br')).toMatchObject({ links: 0, words: 3, terms: ['manda', 'pra'] });
  });
  it('risada conta como palavra, mas não vira termo', () => {
    expect(analyzeText('KKKK boa kkk')).toMatchObject({ laugh: true, words: 3, terms: ['boa'] });
  });
  it('aguenta mensagens enormes', () => {
    const start = performance.now();
    for (const s of ['a'.repeat(65_000) + '@.', 'ha'.repeat(32_000) + '.x', '1.'.repeat(32_000), 'a.'.repeat(32_000)]) analyzeText(s);
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

describe('isLaugh', () => {
  it.each(['kk', 'kkk', 'kkkkj', 'haha', 'hahaha', 'ahah', 'hahahah', 'hehe', 'hihi', 'rs', 'rsrs', 'rsrsrs', 'huehue',
    'hauhau', 'ha-ha', 'lol', 'lmao', 'ashuashuas', 'aushaushau'])('%s é risada', (w) => expect(isLaugh(w)).toBe(true));
  it.each(['k', 'ha', 'ahhh', 'aaah', 'oi', 'rss', 'kg', 'hahaha1', 'casa', 'hoje', 'ele', 'he', 'saúde', 'usuahs', 'husky'])(
    '%s não é risada', (w) => expect(isLaugh(w)).toBe(false));
});

describe('splitEmojis', () => {
  const emojis = (s: string) => splitEmojis(s).emojis;
  it('remove tom de pele e seletor de variação', () => {
    expect(emojis('👍🏽 ❤️ ❤')).toEqual(['👍', '❤', '❤']);
  });
  it('mantém ZWJ, bandeiras e teclas inteiros', () => {
    expect(emojis('👨‍👩‍👧👩🏾‍💻🇧🇷🇵🇹1️⃣')).toEqual(['👨‍👩‍👧', '👩‍💻', '🇧🇷', '🇵🇹', '1⃣']);
    expect(emojis('❤️‍🔥 🏴󠁧󠁢󠁥󠁮󠁧󠁿 🏳️‍🌈')).toHaveLength(3);
  });
  it('não confunde dígitos e símbolos de texto', () => {
    expect(emojis('123 # © café — …')).toEqual([]);
    expect(analyzeText('1️⃣ item')).toMatchObject({ words: 1, terms: ['item'] });
  });
  it('cobre todo emoji de apresentação padrão', () => {
    const re = /^\p{Emoji_Presentation}$/u;
    const missed: string[] = [];
    for (let c = 0x2000; c < 0x20000; c++) {
      const s = String.fromCodePoint(c);
      if (re.test(s) && !(c >= 0x1f1e6 && c <= 0x1f1ff) && !(c >= 0x1f3fb && c <= 0x1f3ff) && emojis(s).length !== 1) {
        missed.push(c.toString(16));
      }
    }
    expect(missed).toEqual([]);
  });
});

describe('buildStopwords', () => {
  it('soma as adicionadas e tira as removidas', () => {
    const s = buildStopwords({ added: [' Praia ', 'mar'], removed: ['VC', 'mar'] });
    expect([s.has('praia'), s.has('mar'), s.has('vc'), s.has('né'), s.has('the')]).toEqual([true, false, false, true, true]);
  });
});
