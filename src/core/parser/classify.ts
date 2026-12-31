import type { MessageKind } from '../types';
import {
  ATTACHED_PREFIXES, ATTACHED_SUFFIXES, isEditedMark, LOCATION, phraseKind, POLL_MARKERS, POLL_OPTIONS,
} from './phrases';

// Marcas invisíveis de direção e BOM. U+200D fica de fora: ele une emojis.
const MARKS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/;
const ALL_MARKS = new RegExp(MARKS.source, 'g');
const STARTS_MARKED = /^\s*\u200E/;

export function stripMarks(text: string): string {
  return MARKS.test(text) ? text.replace(ALL_MARKS, '') : text;
}

export function startsMarked(raw: string): boolean {
  return STARTS_MARKED.test(raw);
}

const AUDIO_EXT = new Set(['opus', 'm4a', 'mp3', 'ogg', 'aac', 'wav', 'amr']);
const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'heic', 'heif']);
const VIDEO_EXT = new Set(['mp4', 'mov', '3gp', 'mkv', 'avi', 'webm', 'm4v']);

/** Uma foto enviada como documento mantém o nome original e conta como documento. */
export function kindFromFileName(name: string): MessageKind {
  const upper = name.toUpperCase();
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  const tagged = (tag: string) => new RegExp(`(?:^|[-_])(?:${tag})[-_]`).test(upper);

  if (ext === 'vcf') return 'contact';
  if (ext === 'webp') return 'sticker';
  if (AUDIO_EXT.has(ext)) return 'audio';
  if (ext === 'gif') return 'gif';
  if (!IMAGE_EXT.has(ext) && !VIDEO_EXT.has(ext)) return 'document';
  if (tagged('STK|STICKER')) return 'sticker';
  if (tagged('PTT|AUD|AUDIO')) return 'audio';
  if (tagged('GIF')) return 'gif';
  if (tagged('IMG|PHOTO')) return 'image';
  if (tagged('VID|VIDEO')) return 'video';
  return 'document';
}

const HAS_EXT = /\.[a-z0-9]{1,8}$/i;

function attachmentKind(line: string, marked: boolean): MessageKind | null {
  let name = '';
  if (line.endsWith(')')) {
    const open = line.lastIndexOf(' (');
    if (open > 0 && ATTACHED_SUFFIXES.includes(line.slice(open + 2, -1).toLowerCase())) name = line.slice(0, open);
  } else if (line.startsWith('<') && line.endsWith('>')) {
    const colon = line.indexOf(':');
    if (colon > 0 && ATTACHED_PREFIXES.includes(line.slice(1, colon).toLowerCase())) name = line.slice(colon + 1, -1);
  }
  name = name.trim();
  return name && (marked || HAS_EXT.test(name)) ? kindFromFileName(name) : null;
}

/** Linha que só anuncia uma mídia, oculta ou anexada. */
function mediaLine(line: string, marked: boolean): MessageKind | null {
  const kind = phraseKind(line);
  if (kind && kind !== 'deleted' && kind !== 'call' && (marked || line.startsWith('<'))) return kind;
  return attachmentKind(line, marked);
}

function splitFirstLine(text: string): [string, string] {
  const nl = text.indexOf('\n');
  return nl < 0 ? [text, ''] : [text.slice(0, nl).trim(), text.slice(nl + 1).trim()];
}

function pollQuestion(text: string): string | null {
  const marker = POLL_MARKERS.find((m) => text.startsWith(m));
  if (!marker) return null;
  const question: string[] = [];
  for (const line of text.slice(marker.length).split('\n')) {
    if (POLL_OPTIONS.some((o) => line.trimStart().startsWith(o))) break;
    question.push(line);
  }
  return question.join('\n').trim();
}

/** Recebe o corpo como está no arquivo, ainda com as marcas invisíveis. */
export function classifyBody(rawBody: string): { kind: MessageKind; text: string; edited?: true } {
  const { edited, ...content } = readBody(rawBody);
  return edited ? { ...content, edited: true } : content;
}

function readBody(rawBody: string): { kind: MessageKind; text: string; edited: boolean } {
  let raw = rawBody.trimEnd();
  let edited = false;
  if (raw.endsWith('>')) {
    const open = raw.lastIndexOf('<');
    if (isEditedMark(raw.slice(open))) {
      raw = raw.slice(0, open).replace(/[\s\u200E]{1,8}$/, '');
      edited = true;
    }
  }

  const clean = stripMarks(raw).trim();
  // Corpo vazio aparece quando o WhatsApp não descreve o conteúdo (ex.: visualização única).
  if (clean === '') return { kind: edited ? 'text' : 'media', text: '', edited };

  const whole = phraseKind(clean);
  if (whole) return { kind: whole, text: '', edited };

  const marked = startsMarked(raw);
  const [first, rest] = splitFirstLine(clean);
  const media = mediaLine(first, marked);
  if (media) return { kind: media, text: rest, edited };

  const question = pollQuestion(clean);
  if (question !== null) return { kind: 'poll', text: question, edited };
  if (LOCATION.test(clean)) return { kind: 'location', text: '', edited };

  if (marked) {
    // "Missed voice call. Tap to call back", "Voice call, 12 min"
    const head = /^([^.,•\n]{1,60})[.,•]/.exec(clean);
    if (head && phraseKind(head[1]) === 'call') return { kind: 'call', text: '', edited };
  }

  // No iPhone o aviso pode vir depois da legenda, precedido da marca U+200E.
  const mark = raw.lastIndexOf('\u200E');
  if (mark > 0) {
    const [line, after] = splitFirstLine(stripMarks(raw.slice(mark)).trim());
    const kind = mediaLine(line, true);
    if (kind) {
      const before = stripMarks(raw.slice(0, mark)).trim();
      // "relatorio.pdf • 5 páginas" foi escrito pelo WhatsApp, não pela pessoa.
      const caption = marked && kind === 'document' ? '' : before;
      return { kind, text: [caption, after].filter(Boolean).join('\n'), edited };
    }
  }
  return { kind: 'text', text: clean, edited };
}
