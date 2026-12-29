import { createChatParser } from '@/core/parser';
import type { ParseResult } from '@/core/types';
import { createTextStream } from './decoder';
import { ImportError, type ReadOptions } from './types';

export function throwIfCancelled(signal?: AbortSignal): void {
  if (signal?.aborted) throw new ImportError('cancelled');
}

/** Uma conversa só com avisos do WhatsApp conta como vazia. */
export function requireChat(result: ParseResult): ParseResult {
  if (result.messages.length === 0) throw new ImportError('not-chat');
  if (result.authors.length === 0) throw new ImportError('empty');
  return result;
}

const nextTick = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });

/**
 * Transforma pedaços de bytes em conversa. `readNext` devolve um pedaço vazio
 * no fim do arquivo.
 */
export async function parseBytes(
  readNext: () => Uint8Array | Promise<Uint8Array>,
  totalBytes: number,
  { onProgress, signal, dateOrder }: ReadOptions = {},
): Promise<ParseResult> {
  const stream = createTextStream();
  const parser = createChatParser({ dateOrder });
  let done = 0;

  for (;;) {
    throwIfCancelled(signal);
    const bytes = await readNext();
    if (bytes.length === 0) break;
    done += bytes.length;
    parser.push(stream.push(bytes));
    onProgress?.(totalBytes > 0 ? Math.min(done / totalBytes, 1) : 0);
    // Devolve a vez para a tela entre um pedaço e outro.
    await nextTick();
  }
  throwIfCancelled(signal);
  if (done === 0) throw new ImportError('empty');

  parser.push(stream.finish());
  const result = requireChat(parser.finish());
  onProgress?.(1);
  return result;
}
