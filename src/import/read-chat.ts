import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { listContents, unzip } from 'react-native-zip-archive';
import type { ParseResult } from '@/core/types';
import { parseBytes, throwIfCancelled } from './parse-bytes';
import { normalizeFileUri, toNativePath } from './paths';
import { suggestTitle } from './title';
import { ImportError, MAX_TEXT_BYTES, type ImportSource, type ReadOptions, type ReadResult } from './types';
import { chooseTranscript } from './zip-choice';

export { ImportError };
export type { ImportErrorCode, ImportSource, ReadOptions, ReadResult } from './types';

const CHUNK_BYTES = 256 * 1024;
const WORK_FOLDER = 'chat-import';

let sweptLeftovers = false;
let jobs = 0;

function remove(item: File | Directory): void {
  try {
    if (item.exists) item.delete();
  } catch {
    // Sem permissão ou já apagado: o sistema limpa o cache depois.
  }
}

/** Pasta só desta leitura. Na primeira vez, apaga sobras de um app encerrado no meio. */
function createWorkDir(): Directory {
  const root = new Directory(Paths.cache, WORK_FOLDER);
  if (!sweptLeftovers) {
    remove(root);
    sweptLeftovers = true;
  }
  const dir = new Directory(root, `${Date.now()}-${++jobs}`);
  dir.create({ intermediates: true });
  return dir;
}

type FileFormat = 'text' | 'zip' | 'empty-zip';

async function detectFormat(file: File): Promise<FileFormat> {
  const handle = file.open(FileMode.ReadOnly);
  try {
    const [p, k, x, y] = await handle.readBytes(4);
    if (p !== 0x50 || k !== 0x4b) return 'text';
    if (x === 3 && y === 4) return 'zip';
    return x === 5 && y === 6 ? 'empty-zip' : 'text';
  } finally {
    handle.close();
  }
}

async function readText(file: File, opts: ReadOptions): Promise<ParseResult> {
  const size = file.size;
  if (size > MAX_TEXT_BYTES) throw new ImportError('too-large');
  const handle = file.open(FileMode.ReadOnly);
  try {
    return await parseBytes(() => handle.readBytes(CHUNK_BYTES), size, opts);
  } finally {
    handle.close();
  }
}

function findOnlyFile(dir: Directory): File | null {
  for (const item of dir.list()) {
    const file = item instanceof Directory ? findOnlyFile(item) : item;
    if (file) return file;
  }
  return null;
}

async function readZip(source: File, work: Directory, opts: ReadOptions): Promise<{ result: ParseResult; path: string }> {
  let zip = source;
  if (source.uri.startsWith('content:')) {
    zip = new File(work, 'source.zip');
    await source.copy(zip);
  }
  const zipPath = toNativePath(zip.uri);
  const entries = await listContents(zipPath).catch(() => { throw new ImportError('zip-broken'); });
  throwIfCancelled(opts.signal);

  const choice = chooseTranscript(entries);
  if ('error' in choice) throw new ImportError(choice.error);

  // Sem `signal`: ao cancelar, a biblioteca devolve antes de a extração parar,
  // e o arquivo poderia reaparecer depois da limpeza.
  const out = new Directory(work, 'out');
  await unzip(zipPath, toNativePath(out.uri), { entries: [choice.entry.path] })
    .catch(() => { throw new ImportError('zip-broken'); });
  throwIfCancelled(opts.signal);

  const text = out.exists ? findOnlyFile(out) : null;
  if (!text) throw new ImportError('zip-broken');
  return { result: await readText(text, opts), path: choice.entry.path };
}

/** Lê .txt ou .zip. Não apaga `source`: quem o obteve usa discardSource() ou clear(). */
export async function readChat(source: ImportSource, opts: ReadOptions = {}): Promise<ReadResult> {
  let work: Directory | null = null;
  try {
    throwIfCancelled(opts.signal);
    const file = new File(normalizeFileUri(source.uri));
    if (!file.exists) throw new ImportError('unreadable');
    if (file.size === 0) throw new ImportError('empty');

    const format = await detectFormat(file);
    if (format === 'empty-zip') throw new ImportError('zip-without-chat');
    if (format === 'text') {
      return { ...(await readText(file, opts)), suggestedTitle: suggestTitle(source.name) };
    }
    work = createWorkDir();
    const { result, path } = await readZip(file, work, opts);
    return { ...result, suggestedTitle: suggestTitle(source.name, path) };
  } catch (error) {
    throw error instanceof ImportError ? error : new ImportError('unreadable');
  } finally {
    if (work) remove(work);
  }
}
