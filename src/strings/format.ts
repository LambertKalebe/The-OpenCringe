/** Formatação sem Intl: o resultado é igual em qualquer aparelho. Datas só com getUTC*. */

let english = false;
export function setFormatLanguage(language: 'pt' | 'en'): void {
  english = language === 'en';
}

const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const WEEKDAYS_PT = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const ON_WEEKDAYS_PT = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'];
const WEEKDAYS_SHORT_PT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const months = () => (english ? MONTHS_EN : MONTHS_PT);
export const weekdays = () => (english ? WEEKDAYS_EN : WEEKDAYS_PT);
export const onWeekdays = () => (english ? WEEKDAYS_EN.map((d) => `on ${d}`) : ON_WEEKDAYS_PT);
export const weekdaysShort = () => (english ? WEEKDAYS_EN.map((d) => d.slice(0, 3)) : WEEKDAYS_SHORT_PT);
const thousands = () => (english ? ',' : '.');

const pad = (n: number) => String(n).padStart(2, '0');

export function formatInt(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, thousands());
}

export function formatDecimal(n: number, digits = 1): string {
  const [int, dec] = n.toFixed(digits).split('.');
  const whole = int.replace(/\B(?=(\d{3})+(?!\d))/g, thousands());
  return dec && Number(dec) !== 0 ? `${whole}${english ? '.' : ','}${dec}` : whole;
}

export function formatPercent(fraction: number): string {
  const value = fraction * 100;
  if (value > 0 && value < 1) return '<1%';
  if (value > 99 && value < 100) return '>99%';
  return `${Math.round(value)}%`;
}

const shortEnglish = (year: number, month: number, day: number) => `${MONTHS_EN[month].slice(0, 3)} ${day}, ${year}`;

export function formatDate(ts: number): string {
  const d = new Date(ts);
  if (english) return shortEnglish(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

export function formatDateLong(ts: number): string {
  const d = new Date(ts);
  if (english) return `${MONTHS_EN[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  return `${d.getUTCDate()} de ${MONTHS_PT[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

/** Para datas do aparelho, como a de criação da análise. */
export function formatLocalDate(ts: number): string {
  const d = new Date(ts);
  if (english) return shortEnglish(d.getFullYear(), d.getMonth(), d.getDate());
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatMonth(month: string): string {
  const [year, m] = month.split('-');
  return `${months()[Number(m) - 1].slice(0, 3)}/${year.slice(2)}`;
}

export function formatMonthLong(month: string): string {
  const [year, m] = month.split('-');
  return `${months()[Number(m) - 1]} ${english ? '' : 'de '}${year}`;
}

export function plural(n: number, one: string, many: string): string {
  return `${formatInt(n)} ${Math.abs(n) === 1 ? one : many}`;
}

/** '4 min', '1 h 20 min', '2 dias e 3 h' */
export function formatMinutes(minutes: number): string {
  if (minutes < 1) return english ? 'under 1 min' : 'menos de 1 min';
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  if (total < 1440) {
    const rest = total % 60;
    return `${Math.floor(total / 60)} h${rest ? ` ${rest} min` : ''}`;
  }
  const hours = Math.round(total / 60);
  const rest = hours % 24;
  return `${plural(Math.floor(hours / 24), english ? 'day' : 'dia', english ? 'days' : 'dias')}${rest ? ` ${english ? 'and' : 'e'} ${rest} h` : ''}`;
}

export function monthIndex(month: string): number {
  const [year, m] = month.split('-').map(Number);
  return year * 12 + m - 1;
}

export function monthFromIndex(index: number): string {
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

export function joinNames(names: string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} ${english ? 'and' : 'e'} ${names[names.length - 1]}`;
}
