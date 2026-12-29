import { describe, expect, it } from 'vitest';
import type { ParsedMessage } from '../types';
import { createChatParser, parseChat } from './index';

const LRM = '\u200E';
const android = (...bodies: string[]) => bodies.map((b, i) => `25/03/2024 14:${String(i).padStart(2, '0')} - ${b}`).join('\n');
const ios = (...bodies: string[]) => bodies.map((b, i) => `[25/03/2024, 14:02:${String(i).padStart(2, '0')}] ${b}`).join('\n');
const only = (text: string): ParsedMessage => {
  const { messages } = parseChat(text);
  expect(messages).toHaveLength(1);
  return messages[0];
};
const at = (...n: [number, number, number, number, number, number?]) => Date.UTC(n[0], n[1] - 1, n[2], n[3], n[4], n[5] ?? 0);

describe('cabeçalhos', () => {
  it.each([
    ['25/03/2024 14:02 - Ana: oi', at(2024, 3, 25, 14, 2)],
    ['25/03/2024, 14:02 - Ana: oi', at(2024, 3, 25, 14, 2)],
    ['25.03.24, 14:02 - Ana: oi', at(2024, 3, 25, 14, 2)],
    ['25-03-2024 14:02 - Ana: oi', at(2024, 3, 25, 14, 2)],
    ['2024-03-05, 14:02 - Ana: oi', at(2024, 3, 5, 14, 2)],
    ['25/3/24 9:05 - Ana: oi', at(2024, 3, 25, 9, 5)],
    ['3/25/24, 2:02 PM - Ana: oi', at(2024, 3, 25, 14, 2)],
    ['3/25/24, 2:02\u202Fpm - Ana: oi', at(2024, 3, 25, 14, 2)],
    ['25/03/2024 12:10\u00A0a.m. - Ana: oi', at(2024, 3, 25, 0, 10)],
    ['25/03/2024 12:10 p.\u00A0m. - Ana: oi', at(2024, 3, 25, 12, 10)],
    ['25/03/2024 1:10 a. m. - Ana: oi', at(2024, 3, 25, 1, 10)],
    ['[25/03/2024, 14:02:11] Ana: oi', at(2024, 3, 25, 14, 2, 11)],
    ['[25/03/24 14:02] Ana: oi', at(2024, 3, 25, 14, 2)],
    ['\uFEFF\u200E[25/03/2024, 2:02:11\u202FPM] Ana: oi', at(2024, 3, 25, 14, 2, 11)],
    ['[2024/03/05, 14:02:11] Ana: oi', at(2024, 3, 5, 14, 2, 11)],
  ])('%j', (line, ts) => {
    expect(only(line)).toEqual({ ts, author: 'Ana', kind: 'text', text: 'oi' });
  });

  it('junta linhas de continuação e aceita CRLF', () => {
    const r = parseChat('25/03/2024 14:02 - Ana: um\r\ndois\r\n\r\ntrês\r\n25/03/2024 14:03 - Beto: ok\r\n');
    expect(r.messages.map((m) => m.text)).toEqual(['um\ndois\n\ntrês', 'ok']);
    expect(r.unrecognizedLines).toBe(0);
  });

  it('conta linhas antes do primeiro cabeçalho', () => {
    const r = parseChat('lixo\n\noutro\n' + android('Ana: oi'));
    expect(r.unrecognizedLines).toBe(2);
  });

  it('formato diferente no meio da conversa é texto colado', () => {
    const r = parseChat(android('Ana: olha') + '\n[25/03/2024, 10:00:00] Beto: antigo');
    expect(r.messages).toHaveLength(1);
    expect(r.messages[0].text).toContain('Beto: antigo');
  });

  it('remove marcas de direção e mantém o U+200D dos emojis', () => {
    expect(only(android('\u202AAna\u202C: oi \u2068@Beto\u2069 👩\u200D💻'))).toMatchObject({ author: 'Ana', text: 'oi @Beto 👩\u200D💻' });
  });

  it('arquivo vazio ou qualquer', () => {
    expect(parseChat('').messages).toEqual([]);
    expect(parseChat('só um texto\n1/2 10:00').unrecognizedLines).toBe(2);
  });
});

describe('ordem da data', () => {
  const lines = (...d: string[]) => d.map((x) => `${x} 10:00 - Ana: oi`).join('\n');

  it('campo maior que 12 decide', () => {
    expect(parseChat(lines('05/03/2024', '13/03/2024'))).toMatchObject({ dateOrder: 'DMY', dateAmbiguous: false });
    expect(parseChat(lines('03/05/2024', '03/13/2024'))).toMatchObject({ dateOrder: 'MDY', dateAmbiguous: false });
  });
  it('sem prova direta, vale a ordem cronológica', () => {
    expect(parseChat(lines('01/02/2024', '02/02/2024', '01/03/2024'))).toMatchObject({ dateOrder: 'DMY', dateAmbiguous: false });
    expect(parseChat(lines('02/01/2024', '02/02/2024', '03/01/2024'))).toMatchObject({ dateOrder: 'MDY', dateAmbiguous: false });
  });
  it('sem nada que decida, dia/mês e ambígua', () => {
    const r = parseChat(lines('05/03/2024'));
    expect(r).toMatchObject({ dateOrder: 'DMY', dateAmbiguous: true });
    expect(r.messages[0].ts).toBe(at(2024, 3, 5, 10, 0));
  });
  it('a escolha manual vence', () => {
    const r = parseChat(lines('05/03/2024'), { dateOrder: 'MDY' });
    expect(r).toMatchObject({ dateOrder: 'MDY', dateAmbiguous: false });
    expect(r.messages[0].ts).toBe(at(2024, 5, 3, 10, 0));
  });
  it('escolha manual não contraria um ano de 4 dígitos', () => {
    expect(parseChat(lines('2024-03-05'), { dateOrder: 'DMY' })).toMatchObject({ dateOrder: 'YMD', messages: [{}] });
    expect(parseChat(lines('13/03/2024'), { dateOrder: 'YMD' })).toMatchObject({ dateOrder: 'DMY', messages: [{}] });
  });
  it('prova contraditória: a maioria vence e o resto é contado', () => {
    const r = parseChat(lines('13/03/2024', '14/03/2024', '03/15/2024') + '\nlinha extra');
    expect(r).toMatchObject({ dateOrder: 'DMY', unrecognizedLines: 2 });
    expect(r.messages).toHaveLength(2);
  });
  it('datas e horas impossíveis', () => {
    const r = parseChat(lines('31/02/2024', '30/01/2024', '29/02/2023') + '\n30/01/2024 25:10 - Ana: x');
    expect(r.messages).toHaveLength(1);
    expect(r.unrecognizedLines).toBe(3);
  });
  it('ordena sem trocar empates', () => {
    const r = parseChat('25/03/2024 10:01 - Ana: b\n25/03/2024 10:01 - Ana: c\n25/03/2024 10:00 - Ana: a');
    expect(r.messages.map((m) => m.text)).toEqual(['a', 'b', 'c']);
  });
});

describe('avisos do sistema', () => {
  it.each([
    'As mensagens e as ligações são protegidas com a criptografia de ponta a ponta.',
    'Ana criou o grupo "Viagem: 2024"',
    'Ana mudou o nome do grupo de "Praia: já" para "Serra: talvez"',
    'Beto changed the subject from "A: b" to "C: d"',
    'Ana saiu', 'Ana adicionou Beto', 'Um aviso que ninguém conhece',
  ])('Android: %s', (line) => {
    const r = parseChat(android(line));
    expect(r.messages[0]).toMatchObject({ kind: 'system', author: null, text: line });
    expect(r.authors).toEqual([]);
  });

  it('Android: pessoa falando de um aviso continua pessoa', () => {
    expect(only(android('Ana: Beto criou o grupo "X: y"'))).toMatchObject({ author: 'Ana', kind: 'text' });
  });

  it.each([
    'Messages and calls are end-to-end encrypted. No one outside of this chat can read them.',
    'As mensagens e ligações são protegidas com a criptografia de ponta a ponta.',
    'Ana criou este grupo', 'Ana adicionou Beto', 'Ana saiu', 'Beto left', 'Você removeu Caio',
    'Ana mudou a imagem deste grupo', 'Ana changed this group’s icon'.replace('’', "'"),
    'Ana mudou o nome do grupo para "A: b"', 'Ana mudou para um novo número',
    'Seu código de segurança com Ana mudou.', 'Ana ativou as mensagens temporárias.',
    'Ana turned on advanced chat privacy', 'Ana ativou a privacidade avançada da conversa',
  ])('iPhone com nome de remetente: %s', (line) => {
    expect(only(ios(`Família: ${LRM}${line}`))).toMatchObject({ kind: 'system', author: null, text: line });
  });

  it('iPhone: sem a marca, ou com a marca e texto comum, é a pessoa', () => {
    expect(only(ios('Ana: Beto saiu'))).toMatchObject({ kind: 'text', author: 'Ana' });
    expect(only(ios(`Ana: ${LRM}bom dia`))).toMatchObject({ kind: 'text', author: 'Ana', text: 'bom dia' });
  });

  it('iPhone: legenda que parece aviso não vira aviso', () => {
    expect(only(ios(`Ana: ${LRM}<attached: 0001-PHOTO-2024.jpg>\nBeto saiu`))).toMatchObject({ kind: 'image', author: 'Ana', text: 'Beto saiu' });
  });
});

describe('tipos de mensagem', () => {
  it.each([
    ['<Media omitted>', 'media'], ['<Mídia oculta>', 'media'], ['<Arquivo de mídia oculto>', 'media'],
    ['<Mi\u0301dia oculta>', 'media'],
    ['image omitted', 'image'], ['imagem ocultada', 'image'], ['imagem omitida', 'image'],
    ['áudio ocultado', 'audio'], ['áudio omitido', 'audio'], ['vídeo omitido', 'video'], ['vídeo ocultado', 'video'],
    ['figurinha omitida', 'sticker'], ['GIF omitido', 'gif'], ['documento omitido', 'document'],
    ['cartão do contato omitido', 'contact'], ['Contact card omitted', 'contact'],
    ['This message was deleted', 'deleted'], ['You deleted this message.', 'deleted'], ['Mensagem apagada', 'deleted'],
    ['Esta mensagem foi apagada.', 'deleted'], ['Você apagou esta mensagem', 'deleted'], ['Essa mensagem foi apagada', 'deleted'],
    ['Missed voice call', 'call'], ['Chamada de vídeo perdida', 'call'],
    ['Localização: https://maps.google.com/?q=-23.5,-46.6', 'location'],
    ['location: https://maps.google.com/?q=1,2', 'location'],
    ['Location: Padaria (https://foursquare.com/v/abc)', 'location'],
  ])('%s', (body, kind) => {
    expect(only(android(`Ana: ${body}`))).toMatchObject({ kind, text: '', author: 'Ana' });
    expect(only(ios(`Ana: ${LRM}${body}`))).toMatchObject({ kind, text: '', author: 'Ana' });
  });

  it.each([
    'imagem ocultada ontem', 'viu a <Mídia oculta> ali?', 'ele disse mensagem apagada', 'location: https://exemplo.com',
    'foto.jpg', 'enquete: quem vai?', 'sobre (arquivo anexado)', 'imagem ocultada\nontem',
  ])('texto comum: %j', (body) => {
    expect(only(android(`Ana: ${body}`))).toMatchObject({ kind: 'text', text: body });
  });

  it.each([
    ['IMG-20240305-WA0001.jpg', 'image'], ['00000012-PHOTO-2024-03-05-14-02-11.jpg', 'image'],
    ['VID-20240305-WA0001.mp4', 'video'], ['0001-VIDEO-2024-03-05.mp4', 'video'],
    ['PTT-20240305-WA0001.opus', 'audio'], ['musica.mp3', 'audio'], ['0002-AUDIO-2024.m4a', 'audio'],
    ['STK-20240305-WA0001.webp', 'sticker'], ['0003-STICKER-2024.webp', 'sticker'],
    ['0004-GIF-2024-03-05.mp4', 'gif'], ['Ana Souza.vcf', 'contact'],
    ['Relatório final.pdf', 'document'], ['praia.jpg', 'document'], ['MEU-IMG-1.pdf', 'document'],
  ])('anexo %s', (name, kind) => {
    for (const suffix of ['arquivo anexado', 'file attached', 'ficheiro anexado']) {
      expect(only(android(`Ana: ${LRM}${name} (${suffix})\nlegenda\naqui`))).toMatchObject({ kind, text: 'legenda\naqui' });
    }
    for (const tag of ['attached', 'anexado']) {
      expect(only(LRM + ios(`Ana: ${LRM}<${tag}: ${name}>`))).toMatchObject({ kind, text: '', author: 'Ana' });
    }
  });

  it('legenda antes ou depois do aviso', () => {
    expect(only(android('Ana: <Mídia oculta>\nolha isso'))).toMatchObject({ kind: 'media', text: 'olha isso' });
    expect(only(ios(`Ana: olha isso ${LRM}imagem ocultada`))).toMatchObject({ kind: 'image', text: 'olha isso' });
    expect(only(ios(`Ana: ${LRM}rel.pdf • ${LRM}5 páginas ${LRM}documento omitido`))).toMatchObject({ kind: 'document', text: '' });
  });

  it.each(['<This message was edited>', '<Mensagem editada>', '<Esta mensagem foi editada>'])('tira %s', (mark) => {
    expect(only(android(`Ana: oi ${mark}`))).toMatchObject({ kind: 'text', text: 'oi' });
    expect(only(ios(`Ana: oi ${LRM}${mark}`))).toMatchObject({ kind: 'text', text: 'oi' });
    expect(only(android(`Ana: ${mark} é o que aparece`)).text).toBe(`${mark} é o que aparece`);
  });

  it('enquete guarda só a pergunta', () => {
    expect(only(android('Ana: ENQUETE:\nPizza hoje?\nOPÇÃO: Sim (2 votos)\nOPÇÃO: Não (0 votos)'))).toMatchObject({ kind: 'poll', text: 'Pizza hoje?' });
    expect(only(ios(`Ana: ${LRM}POLL:\nPizza?\n${LRM}OPTION: Yes (${LRM}1 vote)`))).toMatchObject({ kind: 'poll', text: 'Pizza?' });
  });

  it('chamadas não contam para ninguém', () => {
    const r = parseChat(ios(`Ana: ${LRM}Missed voice call. ${LRM}Tap to call back`, 'Beto: oi', `Ana: ${LRM}Voice call, ${LRM}12 min`));
    expect(r.messages.map((m) => m.kind)).toEqual(['call', 'text', 'call']);
    expect(r.authors).toEqual([{ name: 'Beto', messages: 1 }]);
    expect(only(android('Ligação de voz perdida'))).toMatchObject({ kind: 'call', author: null });
  });

  it('corpo vazio é mídia sem descrição', () => {
    expect(only(android('Ana: '))).toMatchObject({ kind: 'media', text: '', author: 'Ana' });
    expect(only(android('Ana:'))).toMatchObject({ kind: 'media', author: 'Ana' });
  });
});

describe('autores e pedaços', () => {
  it('nomes que são chaves de protótipo', () => {
    const r = parseChat(android('constructor: a', '__proto__: b', 'constructor: c', 'toString: d'));
    expect(r.authors).toEqual([
      { name: 'constructor', messages: 2 }, { name: '__proto__', messages: 1 }, { name: 'toString', messages: 1 },
    ]);
  });

  it('qualquer corte dá o mesmo resultado', () => {
    const text = '\uFEFF' + android('Ana: oi 👩\u200D💻\r\nsegunda', 'Beto: <Mídia oculta>\r', 'Ana saiu', 'Ana: tchau 😀').replace(/\n/g, '\r\n');
    const whole = parseChat(text);
    for (let size = 1; size < 12; size++) {
      const parser = createChatParser();
      for (let i = 0; i < text.length; i += size) parser.push(text.slice(i, i + size));
      expect(parser.finish()).toEqual(whole);
    }
  });

  it('100 mil mensagens e uma linha gigante sem travar', () => {
    const samples = ['oi, tudo bem?', '<Mídia oculta>', 'IMG-20240305-WA0001.jpg (arquivo anexado)', 'kkkkk 😂 olha https://exemplo.com/a', 'texto mais comprido '.repeat(8), 'duas\nlinhas'];
    const lines: string[] = [];
    for (let i = 0; i < 100_000; i++) {
      const d = new Date(Date.UTC(2020, 0, 1) + i * 600_000);
      const p = (n: number) => String(n).padStart(2, '0');
      lines.push(`${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} - ${i % 2 ? 'Ana' : 'Beto'}: ${samples[i % samples.length]}`);
    }
    const text = lines.join('\n');
    const start = performance.now();
    const r = parseChat(text);
    const elapsed = performance.now() - start;
    console.log(`100 mil mensagens: ${elapsed.toFixed(0)} ms`);
    expect(r.messages).toHaveLength(100_000);
    expect(elapsed).toBeLessThan(3000);

    const parser = createChatParser();
    parser.push('25/03/2024 14:02 - Ana: ');
    const begin = performance.now();
    for (let i = 0; i < 20_000; i++) parser.push('a '.repeat(100));
    expect(parser.finish().messages[0].text.length).toBeGreaterThan(3_900_000);
    expect(performance.now() - begin).toBeLessThan(3000);
  });
});

describe('aviso de grupo', () => {
  const chat = (notice: string) => parseChat(`05/03/2024 14:00 - ${notice}\n05/03/2024 14:02 - Ana: oi\n05/03/2024 14:03 - Beto: oi`);
  it.each(['Ana criou o grupo "Trilha"', 'Ana adicionou Caio', 'Caio saiu', 'Ana mudou a imagem do grupo', 'As mensagens deste grupo são protegidas com criptografia de ponta a ponta.'])(
    'reconhece "%s"', (notice) => expect(chat(notice).groupNotice).toBe(true));
  it.each(['As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta.', 'Ana mudou o número de telefone', 'O código de segurança de Ana mudou.', 'Ana ativou as mensagens temporárias'])(
    'não confunde "%s"', (notice) => expect(chat(notice).groupNotice).toBe(false));
  it('ignora a frase escrita por uma pessoa', () => expect(chat('x').groupNotice || parseChat('05/03/2024 14:02 - Ana: Caio saiu').groupNotice).toBe(false));
});
