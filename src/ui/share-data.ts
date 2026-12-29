import { personLetter } from '@/core/ai/privacy';
import type { Insights } from '@/core/insights';
import type { Dataset, Metrics } from '@/core/types';
import { t } from '@/strings';

import { personRows } from './panel/helpers';
import { SHARE_CARDS, type ShareCardKind, type SharePerson } from './share-card';
import type { Colors } from './theme';

/** Pessoas na ordem da imagem, já com as letras no lugar dos nomes quando ocultos. */
export function sharePeople(dataset: Dataset, metrics: Metrics, insights: Insights, palette: Colors, hidden: boolean): SharePerson[] {
  const rows = personRows(dataset, metrics, palette).map((row, index) => ({ row, index }));
  if (metrics.isGroup) rows.sort((a, b) => b.row.metrics.messages - a.row.metrics.messages);
  return rows.map(({ row, index }, i) => ({
    id: row.look.id, index, color: row.color, metrics: row.metrics, insights: insights.people[index],
    name: hidden ? t.share.person(personLetter(i)) : row.metrics.name,
  }));
}

export function availableCards(metrics: Metrics, insights: Insights): ShareCardKind[] {
  const { people } = metrics;
  const ok: Record<ShareCardKind, boolean> = {
    summary: true,
    starts: people.length > 1 && people.some((p) => p.starts > 0),
    replies: people.some((p) => p.replyMedianMinutes !== null),
    time: true,
    interest: !metrics.isGroup && people.length === 2 && people.every((p) => p.interest?.status === 'ok'),
    harmony: insights.harmony?.status === 'ok',
    style: insights.people.some((p) => p.style),
    words: people.some((p) => p.topWords.length > 0 || p.topEmojis.length > 0),
    flags: insights.textFlags.length > 0,
    awards: insights.awards.length > 0,
    milestones: insights.milestones.length > 0,
  };
  return SHARE_CARDS.filter((k) => ok[k]);
}
