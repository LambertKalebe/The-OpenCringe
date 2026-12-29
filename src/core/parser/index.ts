import type { DateOrder, ParsedMessage, ParseResult } from '../types';
import { classifyBody, startsMarked, stripMarks } from './classify';
import { decideOrder, toTimestamp, type DateFields } from './dates';
import { scanHeader } from './header';
import { isGroupNotice, isNotice, NOTICES_WITH_FREE_TEXT, phraseKind } from './phrases';

export interface ParserOptions { dateOrder?: DateOrder }

export interface ChatParser {
  /** aceita pedaços cortados em qualquer ponto */
  push(chunk: string): void;
  finish(): ParseResult;
}

/** Nomes maiores que isto antes de ": " são avisos desconhecidos, não pessoas. */
const MAX_AUTHOR = 120;

export function createChatParser(opts: ParserOptions = {}): ChatParser {
  const messages: ParsedMessage[] = [];
  const dates: DateFields[] = [];
  /** linhas não vazias de cada mensagem, para contar as de data impossível */
  const lineCounts: number[] = [];
  const noticePrefixes = new Map<string, boolean>();

  let pieces: string[] = [];
  let bracketStyle: boolean | null = null;
  let current: { head: string; more: string[]; lines: number } | null = null;
  let strayLines = 0;
  let result: ParseResult | null = null;

  /** Ex.: `Ana mudou o nome do grupo para "Viagem: 2024"` não tem autor. */
  function isNoticePrefix(candidate: string): boolean {
    let known = noticePrefixes.get(candidate);
    if (known === undefined) {
      known = NOTICES_WITH_FREE_TEXT.some((re) => re.test(candidate));
      noticePrefixes.set(candidate, known);
    }
    return known;
  }

  function splitAuthor(head: string): { author: string; body: string } | null {
    let sep = head.indexOf(': ');
    if (sep < 0) {
      const end = head.trimEnd();
      if (!end.endsWith(':')) return null;
      sep = end.length - 1;
    }
    const author = stripMarks(head.slice(0, sep)).trim();
    if (!author || author.length > MAX_AUTHOR || isNoticePrefix(author)) return null;
    return { author, body: head.slice(sep + 1) };
  }

  function closeMessage(): void {
    if (!current) return;
    const { head, more, lines } = current;
    current = null;
    lineCounts.push(lines);

    const tail = more.length ? '\n' + more.join('\n') : '';
    const split = splitAuthor(head);
    if (split) {
      const body = split.body + tail;
      const content = classifyBody(body);
      // No iPhone o aviso pode vir com o nome de alguém, mas sempre com a marca U+200E.
      if (content.kind === 'text' && bracketStyle && startsMarked(body) && isNotice(content.text)) {
        messages.push({ ts: 0, author: null, kind: 'system', text: content.text });
      } else {
        messages.push({ ts: 0, author: split.author, ...content });
      }
      return;
    }
    const text = stripMarks(head + tail).trim();
    if (phraseKind(text) === 'call') messages.push({ ts: 0, author: null, kind: 'call', text: '' });
    else messages.push({ ts: 0, author: null, kind: 'system', text });
  }

  function readLine(line: string): void {
    const header = scanHeader(line);
    // O primeiro cabeçalho fixa o formato: o outro, no meio da conversa, é texto colado.
    if (header && (bracketStyle === null || bracketStyle === header.bracket)) {
      closeMessage();
      bracketStyle = header.bracket;
      const { a, b, c, yearFirst, yearDigits, time } = header;
      dates.push({ a, b, c, yearFirst, yearDigits, time });
      current = { head: line.slice(header.end), more: [], lines: 1 };
      return;
    }
    const filled = stripMarks(line).trim() !== '';
    if (current) {
      current.more.push(line);
      if (filled) current.lines++;
    } else if (filled) {
      strayLines++;
    }
  }

  function takeLine(line: string): void {
    readLine(line.endsWith('\r') ? line.slice(0, -1) : line);
  }

  function push(chunk: string): void {
    if (result) throw new Error('O leitor já foi finalizado.');
    let start = 0;
    for (let nl = chunk.indexOf('\n'); nl >= 0; nl = chunk.indexOf('\n', start)) {
      const part = chunk.slice(start, nl);
      if (pieces.length) {
        pieces.push(part);
        takeLine(pieces.join(''));
        pieces = [];
      } else {
        takeLine(part);
      }
      start = nl + 1;
    }
    if (start < chunk.length) pieces.push(chunk.slice(start));
  }

  function finish(): ParseResult {
    if (result) return result;
    if (pieces.length) takeLine(pieces.join(''));
    pieces = [];
    closeMessage();

    const { order, ambiguous } = decideOrder(dates, opts.dateOrder);
    const kept: ParsedMessage[] = [];
    let unrecognizedLines = strayLines;
    let sorted = true;
    for (let i = 0; i < messages.length; i++) {
      const ts = toTimestamp(dates[i], order);
      if (Number.isNaN(ts)) {
        unrecognizedLines += lineCounts[i];
        continue;
      }
      messages[i].ts = ts;
      if (kept.length && ts < kept[kept.length - 1].ts) sorted = false;
      kept.push(messages[i]);
    }
    if (!sorted) kept.sort((x, y) => x.ts - y.ts);

    const totals = new Map<string, number>();
    for (const m of kept) {
      if (m.author === null || m.kind === 'call' || m.kind === 'system') continue;
      totals.set(m.author, (totals.get(m.author) ?? 0) + 1);
    }

    result = {
      messages: kept,
      authors: Array.from(totals, ([name, count]) => ({ name, messages: count })),
      dateOrder: order,
      dateAmbiguous: ambiguous && kept.length > 0,
      groupNotice: kept.some((m) => m.kind === 'system' && isGroupNotice(m.text)),
      unrecognizedLines,
    };
    return result;
  }

  return { push, finish };
}

export function parseChat(text: string, opts?: ParserOptions): ParseResult {
  const parser = createChatParser(opts);
  parser.push(text);
  return parser.finish();
}
