export const DAY_MS = 86_400_000;

export const dayIndex = (ts: number): number => Math.floor(ts / DAY_MS);

/** Semana começando na segunda-feira (1970-01-01 foi quinta). */
export const weekIndex = (day: number): number => Math.floor((day + 3) / 7);

/** 0 = domingo */
export const weekday = (day: number): number => (((day + 4) % 7) + 7) % 7;

/** Meses contados desde o ano 0. */
export function monthIndex(ts: number): number {
  const d = new Date(ts);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

export function monthLabel(index: number): string {
  const y = Math.floor(index / 12);
  const m = index - y * 12 + 1;
  return `${String(y).padStart(4, '0')}-${m < 10 ? '0' : ''}${m}`;
}

export function parseMonth(label: string): number {
  return Number(label.slice(0, 4)) * 12 + Number(label.slice(5, 7)) - 1;
}

export const monthStart = (index: number): number => Date.UTC(Math.floor(index / 12), index % 12, 1);

/** Versão com memória do último mês, para listas em ordem de tempo. */
export function createMonthReader(): (ts: number) => number {
  let start = 1;
  let end = 0;
  let index = 0;
  return (ts) => {
    if (ts < start || ts >= end) {
      index = monthIndex(ts);
      start = monthStart(index);
      end = monthStart(index + 1);
    }
    return index;
  };
}
