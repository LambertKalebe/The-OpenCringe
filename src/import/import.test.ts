import { describe, expect, it } from 'vitest';
import { createTextStream } from './decoder';
import { parseBytes } from './parse-bytes';
import { normalizeFileUri, toNativePath } from './paths';
import { chooseShared, SHARE_ERRORS, type SharedFile } from './shared-choice';
import { suggestTitle } from './title';
import { chooseTranscript } from './zip-choice';

const utf8 = (s: string) => new TextEncoder().encode(s);
const CHAT = '13/03/2024 14:02 - Ana: olá 👩\u200D💻\n13/03/2024 14:03 - Beto: até amanhã';

function reader(bytes: Uint8Array, size: number) {
  let at = 0;
  return () => bytes.slice(at, (at += size));
}

describe('chooseTranscript', () => {
  const e = (path: string, size = 10, extra = {}) => ({ path, size, isDirectory: false, isEncrypted: false, ...extra });
  const path = (list: ReturnType<typeof e>[]) => {
    const c = chooseTranscript(list);
    return 'entry' in c ? c.entry.path : c.error;
  };

  it('escolhe a conversa', () => {
    expect(path([e('grande.txt', 999), e('_chat.txt')])).toBe('_chat.txt');
    expect(path([e('a.txt', 5), e('b.TXT', 50), e('v.mp4', 9e12)])).toBe('b.TXT');
    expect(path([e('notas.txt', 999), e('Conversa do WhatsApp com Ana.txt')])).toBe('Conversa do WhatsApp com Ana.txt');
  });
  it('ignora o que não serve', () => {
    expect(path([
      e('__MACOSX/_chat.txt'), e('../_chat.txt'), e('/_chat.txt'), e('C:\\_chat.txt'), e('a\\..\\..\\b.txt'),
      e('pasta.txt', 0, { isDirectory: true }), e('_chat.txt', 9, { isEncrypted: true }), e('foto.jpg'),
    ])).toBe('zip-without-chat');
    expect(path([])).toBe('zip-without-chat');
  });
  it('recusa acima de 300 MB', () => {
    expect(path([e('_chat.txt', 301 * 1024 * 1024)])).toBe('too-large');
  });
});

describe('suggestTitle', () => {
  it.each([
    ['Conversa do WhatsApp com Ana Souza.txt', 'Ana Souza'],
    ['Conversa do WhatsApp com Ana (1).txt', 'Ana'],
    ['Conversa do WhatsApp - Família.zip', 'Família'],
    ['WhatsApp Chat with Ana.txt', 'Ana'],
    ['WhatsApp Chat - Ana.zip', 'Ana'],
    ['WhatsApp_Chat_with_Ana.txt', 'Ana'],
    ['Conversa do WhatsApp com Turma (2024).txt', 'Turma (2024)'],
    ['minha conversa.txt', 'minha conversa'],
    ['_chat.txt', ''], ['_chat (2).txt', ''], [null, ''],
  ])('%s', (name, title) => expect(suggestTitle(name)).toBe(title));

  it('combina o zip e o arquivo de dentro', () => {
    expect(suggestTitle('WhatsApp Chat - Ana.zip', '_chat.txt')).toBe('Ana');
    expect(suggestTitle('download.zip', 'Conversa do WhatsApp com Beto.txt')).toBe('Beto');
    expect(suggestTitle(null, '_chat.txt')).toBe('');
  });
});

describe('createTextStream', () => {
  const decode = (bytes: Uint8Array, size: number) => {
    const s = createTextStream();
    let out = '';
    for (let i = 0; i < bytes.length; i += size) out += s.push(bytes.slice(i, i + size));
    return out + s.finish();
  };

  it('UTF-8 cortado em qualquer ponto, com e sem BOM', () => {
    const text = 'aé€😀\u200D çã\n'.repeat(3000);
    for (const size of [1, 2, 3, 5, 7, 4096, 1e6]) {
      expect(decode(utf8(text), size) === text).toBe(true);
      expect(decode(utf8('\uFEFF' + text), size) === text).toBe(true);
    }
    expect(decode(utf8('é'), 1)).toBe('é');
    expect(decode(utf8('a'), 1)).toBe('a');
  });
  it('bytes inválidos iguais aos do TextDecoder', () => {
    let seed = 7;
    for (let round = 0; round < 300; round++) {
      const bytes = Uint8Array.from({ length: 40 }, () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return [0x41, 0xe0, 0xed, 0xf0, 0xf4, 0x80, 0xa0, 0x9f, 0xc0, 0xc3, 0xff, 0xbf][(seed >> 8) % 12];
      });
      const expected = new TextDecoder('utf-8').decode(bytes);
      expect(decode(bytes, 1 + (round % 9))).toBe(expected);
    }
  });
  it('UTF-16 com BOM', () => {
    const text = 'olá 😀';
    const le = [0xff, 0xfe];
    const be = [0xfe, 0xff];
    for (let i = 0; i < text.length; i++) {
      const u = text.charCodeAt(i);
      le.push(u & 255, u >> 8);
      be.push(u >> 8, u & 255);
    }
    for (const size of [1, 3, 100]) {
      expect(decode(Uint8Array.from(le), size)).toBe(text);
      expect(decode(Uint8Array.from(be), size)).toBe(text);
    }
  });
});

describe('parseBytes', () => {
  it('lê em pedaços e informa o progresso', async () => {
    const bytes = utf8(CHAT);
    const seen: number[] = [];
    const r = await parseBytes(reader(bytes, 7), bytes.length, { onProgress: (p) => seen.push(p) });
    expect(r.messages.map((m) => m.text)).toEqual(['olá 👩\u200D💻', 'até amanhã']);
    expect(seen.at(-1)).toBe(1);
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
  });
  it('repassa a ordem da data', async () => {
    const bytes = utf8('05/03/2024 10:00 - Ana: oi');
    expect((await parseBytes(reader(bytes, 99), bytes.length, { dateOrder: 'MDY' })).dateOrder).toBe('MDY');
  });
  it.each([
    ['', 'empty'], ['uma receita de bolo', 'not-chat'], ['13/03/2024 14:02 - Ana saiu', 'empty'],
  ])('%j vira erro', async (text, code) => {
    await expect(parseBytes(reader(utf8(text), 9), text.length)).rejects.toMatchObject({ code });
  });
  it('cancela no meio', async () => {
    const abort = new AbortController();
    const next = reader(utf8(CHAT), 5);
    let reads = 0;
    const run = parseBytes(() => { if (++reads === 3) abort.abort(); return next(); }, 100, { signal: abort.signal });
    await expect(run).rejects.toMatchObject({ code: 'cancelled' });
    expect(reads).toBe(3);
  });
});

describe('arquivos compartilhados', () => {
  const f = (originalName: string, contentMimeType: string, shareType: SharedFile['shareType'] = 'file'): SharedFile =>
    ({ originalName, contentMimeType, shareType, contentUri: `file:/cache/${encodeURIComponent(originalName)}` });

  it('pega a conversa entre as mídias', () => {
    const files = [f('IMG-1.jpg', 'image/jpeg', 'image'), f('notas.txt', 'text/plain'), f('Conversa do WhatsApp com Ana.txt', 'text/plain')];
    expect(chooseShared(files, () => 5).source).toEqual({
      uri: 'file:///cache/Conversa%20do%20WhatsApp%20com%20Ana.txt', name: 'Conversa do WhatsApp com Ana.txt',
    });
  });
  it('erros amigáveis', () => {
    expect(chooseShared([f('a.zip', 'application/zip')], () => 0).error).toBe(SHARE_ERRORS.copyFailed);
    expect(chooseShared([f('a.jpg', 'image/jpeg', 'image')], () => 5).error).toBe(SHARE_ERRORS.noChat);
    expect(chooseShared([{ ...f('', 'text/plain', 'text'), contentUri: null }], () => 5).error).toBe(SHARE_ERRORS.text);
    expect(chooseShared([], () => 5)).toEqual({ source: null, error: null });
  });
});

it('caminhos', () => {
  expect(normalizeFileUri('file:/data/a')).toBe('file:///data/a');
  expect(normalizeFileUri('content://x/1')).toBe('content://x/1');
  expect(toNativePath('file:/data/Conversa%20com%20Jos%C3%A9.zip')).toBe('/data/Conversa com José.zip');
  expect(toNativePath('file:///data/100%.zip')).toBe('/data/100%.zip');
});
