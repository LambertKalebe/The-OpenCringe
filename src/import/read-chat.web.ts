import { parseChat } from '@/core/parser';
import { requireChat, throwIfCancelled } from './parse-bytes';
import { suggestTitle } from './title';
import { ImportError, type ImportSource, type ReadOptions, type ReadResult } from './types';

export { ImportError };
export type { ImportErrorCode, ImportSource, ReadOptions, ReadResult } from './types';

/** Só para conferir as telas no navegador: aceita .txt. */
export async function readChat(source: ImportSource, opts: ReadOptions = {}): Promise<ReadResult> {
  throwIfCancelled(opts.signal);
  let text: string;
  try {
    text = await (await fetch(source.uri)).text();
  } catch {
    throw new ImportError('unreadable');
  }
  throwIfCancelled(opts.signal);
  if (text === '') throw new ImportError('empty');
  if (text.startsWith('PK\x03\x04')) throw new ImportError('unreadable', 'No navegador, só arquivos .txt podem ser lidos.');
  const result = requireChat(parseChat(text, { dateOrder: opts.dateOrder }));
  opts.onProgress?.(1);
  return { ...result, suggestedTitle: suggestTitle(source.name) };
}
