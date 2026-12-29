/** Formatação pt-BR sem Intl: o resultado é igual em qualquer aparelho. Datas só com getUTC*. */

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const ON_WEEKDAYS = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'];
export const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const pad = (n: number) => String(n).padStart(2, '0');

export function formatInt(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatDecimal(n: number, digits = 1): string {
  const [int, dec] = n.toFixed(digits).split('.');
  const whole = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec && Number(dec) !== 0 ? `${whole},${dec}` : whole;
}

export function formatPercent(fraction: number): string {
  const value = fraction * 100;
  if (value > 0 && value < 1) return '<1%';
  if (value > 99 && value < 100) return '>99%';
  return `${Math.round(value)}%`;
}

export function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

export function formatDateLong(ts: number): string {
  const d = new Date(ts);
  return `${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

/** Para datas do aparelho, como a de criação da análise. */
export function formatLocalDate(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatMonth(month: string): string {
  const [year, m] = month.split('-');
  return `${MONTHS[Number(m) - 1].slice(0, 3)}/${year.slice(2)}`;
}

export function formatMonthLong(month: string): string {
  const [year, m] = month.split('-');
  return `${MONTHS[Number(m) - 1]} de ${year}`;
}

export function plural(n: number, one: string, many: string): string {
  return `${formatInt(n)} ${Math.abs(n) === 1 ? one : many}`;
}

/** '4 min', '1 h 20 min', '2 dias e 3 h' */
export function formatMinutes(minutes: number): string {
  if (minutes < 1) return 'menos de 1 min';
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  if (total < 1440) {
    const rest = total % 60;
    return `${Math.floor(total / 60)} h${rest ? ` ${rest} min` : ''}`;
  }
  const hours = Math.round(total / 60);
  const rest = hours % 24;
  return `${plural(Math.floor(hours / 24), 'dia', 'dias')}${rest ? ` e ${rest} h` : ''}`;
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
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}
