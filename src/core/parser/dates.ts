import type { DateOrder } from '../types';
import type { Header } from './header';

export type DateFields = Pick<Header, 'a' | 'b' | 'c' | 'yearFirst' | 'yearDigits' | 'time'>;

/** Date.UTC da data lida nessa ordem, ou NaN se ela não existe. */
export function toTimestamp(f: DateFields, order: DateOrder): number {
  // O ano de 4 dígitos não muda de lugar.
  if (f.time < 0 || (order === 'YMD' ? !f.yearFirst && f.yearDigits === 4 : f.yearFirst)) return NaN;
  let year = f.c;
  let month = f.b;
  let day = f.a;
  if (order === 'MDY') { month = f.a; day = f.b; }
  if (order === 'YMD') { year = f.a; day = f.c; }
  if (f.yearDigits === 2) year += 2000;
  // Date.UTC lê anos 0 a 99 como 1900+; nenhum export tem datas assim.
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) return NaN;
  const midnight = Date.UTC(year, month - 1, day);
  return new Date(midnight).getUTCDate() === day ? midnight + f.time * 1000 : NaN;
}

function backwardSteps(fields: DateFields[], order: DateOrder): number {
  let steps = 0;
  let previous = -Infinity;
  for (const f of fields) {
    const ts = toTimestamp(f, order);
    if (Number.isNaN(ts)) continue;
    if (ts < previous) steps++;
    previous = ts;
  }
  return steps;
}

/** Decide a ordem uma única vez para o arquivo todo. */
export function decideOrder(fields: DateFields[], forced?: DateOrder): { order: DateOrder; ambiguous: boolean } {
  let yearFirst = 0;
  let yearLast = 0;
  let dayFirst = 0;
  let monthFirst = 0;
  for (const f of fields) {
    if (f.yearFirst) { yearFirst++; continue; }
    if (f.yearDigits === 4) yearLast++;
    if (f.a > 12 && f.a <= 31 && f.b <= 12) dayFirst++;
    else if (f.b > 12 && f.b <= 31 && f.a <= 12) monthFirst++;
  }

  // Um ano de 4 dígitos no começo ou no fim vence a escolha manual, que só zeraria a conversa.
  const yearFirstWins = yearFirst * 2 > fields.length;
  if (yearFirstWins) return { order: 'YMD', ambiguous: false };
  if (forced && !(forced === 'YMD' && yearLast > 0)) return { order: forced, ambiguous: false };

  if (dayFirst !== monthFirst) return { order: dayFirst > monthFirst ? 'DMY' : 'MDY', ambiguous: false };
  const dmy = backwardSteps(fields, 'DMY');
  const mdy = backwardSteps(fields, 'MDY');
  if (dmy !== mdy) return { order: dmy < mdy ? 'DMY' : 'MDY', ambiguous: false };
  return { order: 'DMY', ambiguous: true };
}
