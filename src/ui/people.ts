import type { Dataset } from '@/core/types';
import { t } from '@/strings';

import type { Colors } from './theme';

export interface PersonLook {
  id: number;
  name: string;
  /** null = entra em "outros" */
  slot: number | null;
}

const looks = new WeakMap<Dataset, PersonLook[]>();

/** A cor vem do total da conversa inteira: não muda com o período nem com o gráfico. */
export function personLooks(dataset: Dataset): PersonLook[] {
  const saved = looks.get(dataset);
  if (saved) return saved;
  const { participants, events, me } = dataset;
  const totals = participants.map(() => 0);
  for (const e of events) totals[e.a]++;
  const order = participants.map((_, i) => i);
  if (participants.length > 2) order.sort((a, b) => totals[b] - totals[a] || a - b);
  const slots = new Map(order.map((person, slot) => [person, slot < 8 ? slot : null]));
  const result = participants.map((p, i) => ({ id: p.id, name: i === me ? `${p.name} (${t.common.you})` : p.name, slot: slots.get(i) ?? null }));
  looks.set(dataset, result);
  return result;
}

export const personColor = (look: PersonLook | undefined, colors: Colors): string =>
  look && look.slot !== null ? colors.people[look.slot] : colors.others;
