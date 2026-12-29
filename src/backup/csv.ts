import type { Insights } from '@/core/insights/types';
import type { Metrics } from '@/core/types';

/** Aspas e proteção contra texto que uma planilha executaria como fórmula. */
export function csvCell(value: string | number | null): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(Number(value.toFixed(4)));
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Uma linha por pessoa e, depois, uma por mês. Só números, sem trechos. */
export function metricsToCsv(metrics: Metrics, insights: Insights, names: string[]): string {
  const rows: (string | number | null)[][] = [
    ['person', 'messages', 'share', 'words', 'starts', 'start_share', 'reply_median_min', 'replies', 'doubles', 'unanswered', 'ends', 'night_share', 'laughs', 'question_share', 'words_per_turn', 'interest', 'style', 'emojis', 'deleted', 'typing_min'],
    ...metrics.people.map((p, i) => [
      names[i], p.messages, p.share, p.words, p.starts, p.startShare, p.replyMedianMinutes, p.repliesMeasured, p.doubles, p.unanswered, p.ends,
      p.nightShare, p.laughs, p.questionShare, p.medianWordsPerTurn, p.interest?.status === 'ok' ? p.interest.score : null,
      insights.people[i].style?.main ?? null, insights.people[i].emojis, p.kinds.deleted, insights.people[i].typingMinutes,
    ]),
    [],
    ['month', ...names],
    ...insights.pulse.map((m) => [m.month, ...m.messages]),
  ];
  return `\uFEFF${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}
