import type { Dataset, Metrics, Period, PersonMetrics } from '@/core/types';
import { t } from '@/strings';
import { formatMonthLong, formatPercent, monthFromIndex, monthIndex } from '@/strings/format';

import type { BarItem } from '../charts/bars';
import { personColor, personLooks, type PersonLook } from '../people';
import type { Colors } from '../theme';

/** Quase empate: diferença pequena demais para apontar alguém. */
const EVEN_POINTS = 0.05;

export interface PersonRow { metrics: PersonMetrics; look: PersonLook; color: string; name: string }

export function personRows(dataset: Dataset, metrics: Metrics, colors: Colors): PersonRow[] {
  const looks = personLooks(dataset);
  return metrics.people.map((person, i) => ({ metrics: person, look: looks[i], color: personColor(looks[i], colors), name: looks[i].name }));
}

/** Maior primeiro; quem não tem dado vai para o fim. */
export function ranked(rows: PersonRow[], pick: (p: PersonMetrics) => number | null, ascending = false): PersonRow[] {
  return [...rows].sort((a, b) => {
    const x = pick(a.metrics);
    const y = pick(b.metrics);
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return ascending ? x - y : y - x;
  });
}

export function toBars(rows: PersonRow[], pick: (p: PersonMetrics) => number | null, label: (p: PersonMetrics) => string, note?: (p: PersonMetrics) => string): BarItem[] {
  return rows.map((row) => ({
    key: row.look.id, name: row.name, color: row.color, value: pick(row.metrics), label: label(row.metrics), note: note?.(row.metrics),
  }));
}

/** Os dois primeiros estão praticamente empatados? */
export function isEven(rows: PersonRow[], share: (p: PersonMetrics) => number): boolean {
  return rows.length > 1 && share(rows[0].metrics) - share(rows[1].metrics) < EVEN_POINTS;
}

/** Em conversas a dois: a porcentagem mostrada é a mesma, então a frase não aponta ninguém. */
export function sameShown(rows: PersonRow[], share: (p: PersonMetrics) => number): boolean {
  return rows.length === 2 && formatPercent(share(rows[0].metrics)) === formatPercent(share(rows[1].metrics));
}

export function lastMonths(months: string[], count: number): Period {
  const last = months[months.length - 1];
  const from = monthFromIndex(monthIndex(last) - count + 1);
  return { from: from < months[0] ? months[0] : from, to: last };
}

export const samePeriod = (a: Period | null, b: Period | null) => a?.from === b?.from && a?.to === b?.to;

export const periodText = (p: Period) => (p.from === p.to ? formatMonthLong(p.from) : t.period.range(formatMonthLong(p.from), formatMonthLong(p.to)));

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function periodFromParams(params: { from?: string; to?: string }): Period | null {
  const { from, to } = params;
  return from && to && MONTH.test(from) && MONTH.test(to) && from <= to ? { from, to } : null;
}
