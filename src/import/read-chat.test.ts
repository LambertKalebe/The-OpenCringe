import { beforeEach, describe, expect, it, vi } from 'vitest';

// Sistema de arquivos falso: caminho -> bytes, ou null para pasta.
const disk = vi.hoisted(() => ({
  nodes: new Map<string, Uint8Array | null>(),
  openHandles: 0,
  zipEntries: [] as { path: string; size: number; isDirectory: boolean; isEncrypted: boolean }[],
  zipText: '',
  zipFails: false,
  unzipped: [] as string[],
}));

vi.mock('expo-file-system', () => {
  const join = (parts: (string | { uri: string })[]) =>
    parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/').replace(/([^:/])\/+/g, '$1/').replace(/\/$/, '');
  class Node {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) { this.uri = join(parts); }
    get exists() { return disk.nodes.has(this.uri); }
    delete() {
      if (!this.exists) throw new Error('não existe');
      for (const key of [...disk.nodes.keys()]) if (key === this.uri || key.startsWith(this.uri + '/')) disk.nodes.delete(key);
    }
  }
  class File extends Node {
    get size() { return disk.nodes.get(this.uri)?.length ?? 0; }
    async copy(to: File) { disk.nodes.set(to.uri, disk.nodes.get(this.uri) ?? null); }
    open() {
      const bytes = disk.nodes.get(this.uri);
      if (!bytes) throw new Error('sem arquivo');
      let at = 0;
      disk.openHandles++;
      return { readBytes: async (n: number) => bytes.slice(at, (at += n)), close: () => { disk.openHandles--; } };
    }
  }
  class Directory extends Node {
    create() { disk.nodes.set(this.uri, null); }
    list() {
      return [...disk.nodes.keys()]
        .filter((k) => k.startsWith(this.uri + '/') && !k.slice(this.uri.length + 1).includes('/'))
        .map((k) => (disk.nodes.get(k) === null ? new Directory(k) : new File(k)));
    }
  }
  return { File, Directory, Paths: { cache: { uri: 'file:///cache' } }, FileMode: { ReadOnly: 'r' } };
});

vi.mock('react-native-zip-archive', () => ({
  listContents: async () => {
    if (disk.zipFails) throw new Error('zip');
    return disk.zipEntries;
  },
  unzip: async (_from: string, to: string, { entries }: { entries: string[] }) => {
    disk.unzipped.push(...entries);
    disk.nodes.set(`file://${to}`, null);
    disk.nodes.set(`file://${to}/${entries[0]}`, new TextEncoder().encode(disk.zipText));
  },
}));

const { readChat } = await import('./read-chat');

const CHAT = '13/03/2024 14:02 - Ana: oi\n13/03/2024 14:03 - Beto: olá';
const put = (uri: string, content: string) => disk.nodes.set(uri, new TextEncoder().encode(content));
const leftovers = () => [...disk.nodes.keys()].filter((k) => /chat-import\/./.test(k));
const ZIP = { uri: 'file:///in/x.bin', name: 'WhatsApp Chat - Ana.zip' };

describe('readChat', () => {
  beforeEach(() => {
    disk.nodes.clear();
    Object.assign(disk, { openHandles: 0, zipFails: false, zipText: CHAT, unzipped: [] });
    disk.zipEntries = [
      { path: '_chat.txt', size: 50, isDirectory: false, isEncrypted: false },
      { path: 'video.mp4', size: 5e9, isDirectory: false, isEncrypted: false },
    ];
    put(ZIP.uri, 'PK\x03\x04resto');
  });

  it('lê .txt e não apaga a origem', async () => {
    put('file:///in/a.txt', CHAT);
    const r = await readChat({ uri: 'file:/in/a.txt', name: 'Conversa do WhatsApp com Ana.txt' });
    expect(r.messages).toHaveLength(2);
    expect(r.suggestedTitle).toBe('Ana');
    expect(disk.nodes.has('file:///in/a.txt')).toBe(true);
    expect(disk.openHandles).toBe(0);
  });

  it('reconhece zip pelo conteúdo, extrai só a conversa e limpa', async () => {
    const r = await readChat(ZIP);
    expect(r).toMatchObject({ suggestedTitle: 'Ana' });
    expect(r.messages).toHaveLength(2);
    expect(disk.unzipped).toEqual(['_chat.txt']);
    expect(leftovers()).toEqual([]);
    expect(disk.nodes.has(ZIP.uri)).toBe(true);
    expect(disk.openHandles).toBe(0);
  });

  it('erros limpam os temporários', async () => {
    const fails = (code: string) => expect(readChat(ZIP)).rejects.toMatchObject({ name: 'ImportError', code });
    disk.zipText = 'receita de bolo';
    await fails('not-chat');
    disk.zipFails = true;
    await fails('zip-broken');
    disk.zipFails = false;
    disk.zipEntries = [];
    await fails('zip-without-chat');
    put(ZIP.uri, 'PK\x05\x06');
    await fails('zip-without-chat');
    put(ZIP.uri, '');
    await fails('empty');
    disk.nodes.delete(ZIP.uri);
    await fails('unreadable');
    expect(leftovers()).toEqual([]);
    expect(disk.openHandles).toBe(0);
  });

  it('cancelar limpa os temporários', async () => {
    const abort = new AbortController();
    await expect(readChat(ZIP, { signal: abort.signal, onProgress: () => abort.abort() })).rejects.toMatchObject({ code: 'cancelled' });
    expect(leftovers()).toEqual([]);
    expect(disk.openHandles).toBe(0);
    await expect(readChat(ZIP, { signal: abort.signal })).rejects.toMatchObject({ code: 'cancelled' });
  });
});
