import type { ParsedMessage, SampleLine } from '../types';

export interface SampleOptions {
  /** total de caracteres guardados */
  maxChars: number;
}

export const DEFAULT_SAMPLE: SampleOptions = { maxChars: 60_000 };

const LINE_CHARS = 280;
/** Mensagens seguidas por bloco: trechos soltos perderiam o sentido. */
const BLOCK = 24;

/**
 * Blocos de mensagens seguidas espalhados pela conversa, mais o final inteiro.
 * Metade do espaço vai para o final, que é o que mais interessa numa pergunta à IA.
 */
export function createSampler({ maxChars }: SampleOptions) {
  const half = maxChars / 2;
  let recent: SampleLine[] = [];
  let recentChars = 0;
  let head = 0;
  let blocks: { lines: SampleLine[]; chars: number }[] = [];
  let chars = 0;
  let step = 1;
  let index = 0;

  const toBlocks = (line: SampleLine) => {
    const block = Math.floor(index++ / BLOCK);
    if (block % step !== 0) return;
    if ((index - 1) % BLOCK === 0) blocks.push({ lines: [], chars: 0 });
    const last = blocks[blocks.length - 1];
    last.lines.push(line);
    last.chars += line.text.length;
    chars += line.text.length;
    if (chars > half && blocks.length > 1) {
      blocks = blocks.filter((_, i) => i % 2 === 0);
      step *= 2;
      chars = blocks.reduce((sum, b) => sum + b.chars, 0);
    }
  };

  return {
    read({ ts, text }: ParsedMessage, a: number): void {
      const clean = text.replace(/\s+/g, ' ').trim();
      if (!clean) return;
      const line = { ts, a, text: clean.length > LINE_CHARS ? `${clean.slice(0, LINE_CHARS - 1).replace(/[\uD800-\uDBFF]$/, '')}…` : clean };
      recent.push(line);
      recentChars += line.text.length;
      while (recentChars > half && head < recent.length - 1) {
        const old = recent[head++];
        recentChars -= old.text.length;
        toBlocks(old);
      }
      if (head > 2000) {
        recent = recent.slice(head);
        head = 0;
      }
    },
    finish: (): SampleLine[] => [...blocks.flatMap((b) => b.lines), ...recent.slice(head)],
  };
}
