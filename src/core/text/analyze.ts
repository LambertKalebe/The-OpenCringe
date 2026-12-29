import { splitEmojis } from './emoji';

const EXPLICIT_URL = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
// Endereço sem http: só terminações comuns, para não confundir com falta de espaço após o ponto.
const BARE_URL =
  /(^|[^\w@./-])((?:[a-z0-9-]+\.)+(?:com|net|org|gov|edu|io|app|dev|br|pt)(?:\.[a-z]{2})?(?![\w-]|\.\w)(?:\/[^\s<>"]*|\?\w+=[^\s<>"]*)?|(?:youtu\.be|wa\.me|t\.me|bit\.ly)\/[^\s<>"]*)/gi;
const EMAIL = /[\w.+-]{1,64}@[\w-]+(?:\.[\w-]+)+/g;
const TRAILING = /[.,;:!?)\]}'*_~…]+$/;

// Números com separador (10:30, 1.500, 25/12) contam como um token só.
const TOKEN = /\d+(?:[.,:/]\d+)+\p{L}*|[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’-][\p{L}\p{N}][\p{L}\p{N}\p{M}]*)*/gu;
const TWO_LETTERS = /\p{L}.*\p{L}/u;
const NON_ASCII = /[^\x00-\x7F]/;

const LAUGHS = [
  /^k{2,}$/,
  /^k{3,}[a-z]?$/,
  /^(?:ka){3,}k?$/,
  /^[ah]*ha[ah]*ha[ah]*$/,
  /^[eh]*he[eh]*he[eh]*$/,
  /^[ih]*hi[ih]*hi[ih]*$/,
  /^(?:(?:ah){2,}|(?:eh){2,}|(?:ih){2,})$/,
  /^(?:rs|(?:rs){2,}r?)$/,
  /^(?:(?:hue){2,}|ue(?:hue)+|(?:hua){2,}h?|(?:hau){2,}h?)$/,
  /^(?:lo+l|lmao+|lmfao+)$/,
  // Risada de teclado: só a, s, h, u, e com começo típico.
  /^(?:ashu|ahsu|aush|hasu|hsua|hsau|haus|huas|suah|shua|uahs|uash)[ahsu]{3,}$/,
];
const LAUGH_START = /^[kaheirlsu]/;

export function isLaugh(token: string): boolean {
  if (token.length < 2 || !LAUGH_START.test(token)) return false;
  const t = token.includes('-') ? token.replace(/-/g, '') : token;
  return LAUGHS.some((re) => re.test(t));
}

export interface TextStats {
  words: number;
  chars: number;
  question: boolean;
  links: number;
  laugh: boolean;
  /** palavras em minúsculas que entram na contagem de termos */
  terms: string[];
  emojis: string[];
}

function countCodePoints(s: string): number {
  let n = s.length;
  for (let i = 0; i < s.length - 1; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        n--;
        i++;
      }
    }
  }
  return n;
}

export function analyzeText(raw: string): TextStats {
  const trimmed = raw.trim();
  const stats: TextStats = {
    words: 0, chars: 0, question: false, links: 0, laugh: false, terms: [], emojis: [],
  };
  if (trimmed === '') return stats;
  stats.chars = countCodePoints(trimmed);

  let text = NON_ASCII.test(trimmed) ? trimmed.normalize('NFC') : trimmed;

  if (text.includes('.') || text.includes('://')) {
    const cut = (url: string) => {
      stats.links++;
      // Pontuação no fim pertence à frase, não ao link.
      return ' ' + (TRAILING.exec(url)?.[0] ?? '') + ' ';
    };
    text = text.replace(EXPLICIT_URL, cut);
    // E-mail vale uma palavra, sem virar termo.
    if (text.includes('@')) text = text.replace(EMAIL, ' 0 ');
    text = text.replace(BARE_URL, (_m, before: string, url: string) => before + cut(url));
  }
  stats.question = text.includes('?');

  const { rest, emojis } = splitEmojis(text);
  stats.emojis = emojis;

  const tokens = rest.toLowerCase().match(TOKEN);
  if (tokens) {
    stats.words = tokens.length;
    for (const token of tokens) {
      if (isLaugh(token)) stats.laugh = true;
      else if (TWO_LETTERS.test(token)) stats.terms.push(token.includes('’') ? token.replace(/’/g, "'") : token);
    }
  }
  return stats;
}
