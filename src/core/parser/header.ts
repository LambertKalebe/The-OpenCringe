export interface Header {
  bracket: boolean;
  /** campos da data na ordem do arquivo */
  a: number;
  b: number;
  c: number;
  yearFirst: boolean;
  yearDigits: number;
  /** segundos desde a meia-noite, ou -1 se a hora não existe */
  time: number;
  /** onde começa o autor ou o aviso */
  end: number;
}

const isDigit = (c: number) => c >= 48 && c <= 57;
const isSpace = (c: number) => c === 32 || c === 0xa0 || c === 0x202f || c === 0x2009 || c === 9;
const isMark = (c: number) =>
  c === 0x200e || c === 0x200f || c === 0xfeff || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);

/** Varredura caractere a caractere: custo linear, sem retrocesso de regex. */
export function scanHeader(line: string): Header | null {
  let i = 0;
  let digits = 0;

  const skipMarks = () => { while (isMark(line.charCodeAt(i))) i++; };
  const skipBlank = () => {
    for (let c = line.charCodeAt(i); isSpace(c) || isMark(c); c = line.charCodeAt(i)) i++;
  };
  const readNumber = (max: number) => {
    let n = 0;
    digits = 0;
    for (let c = line.charCodeAt(i); isDigit(c); c = line.charCodeAt(i)) {
      if (++digits > max) return -1;
      n = n * 10 + c - 48;
      i++;
    }
    return digits ? n : -1;
  };

  skipMarks();
  const bracket = line[i] === '[';
  if (bracket) { i++; skipMarks(); }

  const a = readNumber(4);
  if (a < 0 || digits === 3) return null;
  const yearFirst = digits === 4;
  const sep = line[i];
  if (sep !== '/' && sep !== '.' && sep !== '-') return null;
  i++;
  const b = readNumber(2);
  if (b < 0 || line[i] !== sep) return null;
  i++;
  const c = readNumber(yearFirst ? 2 : 4);
  if (c < 0 || (!yearFirst && digits !== 2 && digits !== 4)) return null;
  const yearDigits = yearFirst ? 4 : digits;

  const dateEnd = i;
  skipBlank();
  if (line[i] === ',') { i++; skipBlank(); }
  if (i === dateEnd) return null;

  let hour = readNumber(2);
  if (hour < 0 || line[i] !== ':') return null;
  i++;
  const minute = readNumber(2);
  if (minute < 0 || digits !== 2) return null;
  let second = 0;
  if (line[i] === ':') {
    i++;
    second = readNumber(2);
    if (second < 0 || digits !== 2) return null;
  }

  skipBlank();
  const half = line[i]?.toLowerCase();
  if (half === 'a' || half === 'p') {
    i++;
    if (line[i] === '.') i++;
    skipBlank();
    if (line[i]?.toLowerCase() !== 'm') return null;
    i++;
    if (line[i] === '.') i++;
    skipBlank();
    if (half === 'p' && hour < 12) hour += 12;
    else if (half === 'a' && hour === 12) hour = 0;
  }

  if (bracket) {
    if (line[i] !== ']') return null;
    i++;
  } else {
    if (line[i] !== '-' && line[i] !== '–') return null;
    i++;
    if (i < line.length && !isSpace(line.charCodeAt(i))) return null;
  }
  while (isSpace(line.charCodeAt(i))) i++;

  const valid = hour < 24 && minute < 60 && second < 60;
  return { bracket, a, b, c, yearFirst, yearDigits, time: valid ? hour * 3600 + minute * 60 + second : -1, end: i };
}
