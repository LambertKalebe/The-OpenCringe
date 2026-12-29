import { hasChatPrefix } from './title';
import { MAX_TEXT_BYTES } from './types';

export interface ZipEntryInfo { path: string; size: number; isDirectory: boolean; isEncrypted: boolean }

export type ZipChoice<T> = { entry: T } | { error: 'zip-without-chat' | 'too-large' };

const segments = (path: string) => path.split(/[/\\]/);

function isSafe(path: string): boolean {
  return !/^(?:[/\\]|[a-z]:)/i.test(path) && !path.includes('\0') && !segments(path).includes('..');
}

function rank(path: string): number {
  const name = segments(path).pop() ?? '';
  if (name.toLowerCase() === '_chat.txt') return 2;
  return hasChatPrefix(name) ? 1 : 0;
}

/** `_chat.txt`, depois o nome padrão do WhatsApp, depois o maior .txt. */
export function chooseTranscript<T extends ZipEntryInfo>(entries: readonly T[]): ZipChoice<T> {
  let best: T | null = null;
  for (const entry of entries) {
    if (entry.isDirectory || entry.isEncrypted || !/\.txt$/i.test(entry.path)) continue;
    if (!isSafe(entry.path) || segments(entry.path).includes('__MACOSX')) continue;
    const gain = best ? rank(entry.path) - rank(best.path) : 1;
    if (!best || gain > 0 || (gain === 0 && entry.size > best.size)) best = entry;
  }
  if (!best) return { error: 'zip-without-chat' };
  return best.size > MAX_TEXT_BYTES ? { error: 'too-large' } : { entry: best };
}
