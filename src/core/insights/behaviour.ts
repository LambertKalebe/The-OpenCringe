import type { Metrics } from '../types';
import { median } from '../metrics/rank';
import type { BehaviourFlag, PersonInsights, Pulse } from './types';

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/**
 * Compara os três últimos meses com os três anteriores. O último mês quase sempre
 * está pela metade, então sai da conta quando há meses suficientes.
 */
function windows(pulse: Pulse[]): { before: Pulse[]; after: Pulse[] } | null {
  const full = pulse.length >= 7 ? pulse.slice(0, -1) : pulse;
  return full.length < 6 ? null : { before: full.slice(-6, -3), after: full.slice(-3) };
}

/** Regras fixas sobre os números de uma conversa a dois. */
export function findBehaviour(metrics: Metrics, insights: PersonInsights[], pulse: Pulse[]): BehaviourFlag[] {
  const { people } = metrics;
  if (metrics.isGroup || people.length !== 2 || people[0].interest?.status !== 'ok') return [];
  const flags: BehaviourFlag[] = [];
  const red = (key: BehaviourFlag['key'], person: number | null, value: number, other?: number) => flags.push({ key, kind: 'red', person, value, other });
  const green = (key: BehaviourFlag['key'], person: number | null, value: number, other?: number) => flags.push({ key, kind: 'green', person, value, other });

  const starter = people[0].startShare >= people[1].startShare ? 0 : 1;
  const starts = people[starter].startShare;
  if (starts >= 0.75) red('oneSidedStarts', starter, starts);
  else if (starts <= 0.58) green('balancedStarts', null, starts);

  const talker = people[0].share >= people[1].share ? 0 : 1;
  if (people[talker].share >= 0.7) red('oneSidedTalk', talker, people[talker].share);
  else if (people[talker].share <= 0.57) green('balancedTalk', null, people[talker].share);

  const speeds = people.map((p) => p.replyMedianMinutes ?? Infinity);
  if (Math.max(...speeds) <= 5) green('fastBoth', null, Math.max(...speeds));

  people.forEach((p, i) => {
    const questions = p.questionTurns;
    if (questions >= 10 && p.unanswered !== null && p.unanswered / questions >= 0.12) red('unanswered', i, p.unanswered, questions);
    const dry = insights[i].marks?.dry ?? 0;
    if (dry / p.messages >= 0.2) red('dryReplies', i, dry / p.messages);
    const other = 1 - i;
    // Quem some é quem não escreveu por último e também não voltou primeiro.
    const gone = insights[other].comebacks;
    if (gone >= 5 && gone >= 3 * Math.max(1, insights[i].comebacks)) red('vanishing', i, gone);
  });
  if (people.every((p) => p.questionShare >= 0.15)) green('curious', null, Math.min(...people.map((p) => p.questionShare)));
  if (people.every((p) => p.messages && p.laughs / p.messages >= 0.1)) green('laughing', null, Math.min(...people.map((p) => p.laughs / p.messages)));
  if (metrics.days >= 60 && metrics.activeDays / metrics.days >= 0.7) green('steady', null, metrics.activeDays / metrics.days);

  const split = windows(pulse);
  if (split) {
    const volume = [split.before, split.after].map((months) => sum(months.map((m) => sum(m.messages))));
    if (volume[0] >= 60 && volume[1] <= volume[0] * 0.5) red('fading', null, 1 - volume[1] / volume[0]);
    if (volume[0] >= 60 && volume[1] >= volume[0] * 1.5) green('growing', null, volume[1] / volume[0] - 1);
    people.forEach((_, i) => {
      const [was, now] = [split.before, split.after].map((months) => median(months.flatMap((m) => m.replyMedian[i] ?? [])));
      if (was !== null && now !== null && now >= 10 && now >= was * 2.5) red('slowing', i, now, was);
    });
  }
  return flags;
}
