import { t } from '@/strings';
import { formatInt, formatMinutes, formatPercent } from '@/strings/format';

import { Card } from '../card';
import { Bars } from '../charts/bars';
import { Versus } from '../charts/split';
import { AppText } from '../text';
import { isEven, ranked, toBars, type PersonRow } from './helpers';
import type { TabProps } from './summary-tab';

function repliesText(rows: PersonRow[]): string {
  const [a, b] = rows.filter((r) => r.metrics.replyMedianMinutes !== null);
  if (!a) return t.panel.noData;
  const first = formatMinutes(a.metrics.replyMedianMinutes ?? 0);
  if (!b || rows.length > 2) return t.cards.replies.result(a.name, first);
  const second = formatMinutes(b.metrics.replyMedianMinutes ?? 0);
  return first === second ? t.cards.replies.same(first) : t.cards.replies.two(a.name, first, b.name, second);
}

export function DynamicsTab({ metrics, rows, criteria }: TabProps) {
  const { isGroup, conversations } = metrics;
  const starts = ranked(rows, (p) => p.starts);
  const replies = ranked(rows, (p) => p.replyMedianMinutes, true);
  const doubles = ranked(rows, (p) => p.doubles);
  const unanswered = ranked(rows, (p) => p.unanswered);
  const ends = ranked(rows, (p) => p.ends);
  const totalUnanswered = rows.reduce((sum, r) => sum + (r.metrics.unanswered ?? 0), 0);
  const late = rows.reduce((sum, r) => sum + r.metrics.lateReplies, 0);
  const totalEnds = rows.reduce((sum, r) => sum + r.metrics.ends, 0);
  const endShare = (n: number) => (totalEnds ? n / totalEnds : 0);
  const anyStart = starts[0].metrics.starts > 0;

  return (
    <>
      <Card
        title={t.cards.starts.title}
        result={!anyStart ? t.panel.noData
          : isEven(starts, (p) => p.startShare) ? (isGroup ? t.cards.starts.evenGroup : t.cards.starts.even)
            : t.cards.starts.result(starts[0].name, formatPercent(starts[0].metrics.startShare))}
        how={t.cards.starts.how(criteria)}
      >
        {rows.length === 2 && anyStart ? (
          <Versus
            label={t.cards.starts.chart}
            parts={rows.map((r) => ({
              key: r.look.id, name: r.name, share: r.metrics.startShare, percent: formatPercent(r.metrics.startShare), count: `${formatInt(r.metrics.starts)} ${t.cards.total.conversations}`, color: r.color,
            }))}
          />
        ) : <Bars label={t.cards.starts.chart} items={toBars(starts, (p) => p.starts, (p) => formatInt(p.starts), (p) => formatPercent(p.startShare))} />}
        {late > 0 ? <AppText variant="small" tone="muted">{t.cards.starts.late(late)}</AppText> : null}
      </Card>

      {rows.length > 1 ? (
        <Card
          title={t.cards.replies.title}
          badge={isGroup ? t.panel.approximate : undefined}
          result={repliesText(replies)}
          how={isGroup ? `${t.cards.replies.how(criteria)} ${t.cards.replies.howGroup}` : t.cards.replies.how(criteria)}
        >
          <Bars
            label={t.cards.replies.chart}
            items={toBars(
              replies, (p) => p.replyMedianMinutes,
              (p) => (p.replyMedianMinutes === null ? t.compare.none : formatMinutes(p.replyMedianMinutes)),
              (p) => t.cards.replies.measured(p.repliesMeasured),
            )}
          />
        </Card>
      ) : null}

      {!isGroup && rows.length === 2 ? (
        <>
          <Card
            title={t.cards.doubles.title}
            result={!doubles[0].metrics.doubles ? t.cards.doubles.none
              : doubles[0].metrics.doubles === doubles[1].metrics.doubles ? t.cards.doubles.even
                : t.cards.doubles.result(doubles[0].name, doubles[0].metrics.doubles)}
            how={t.cards.doubles.how(criteria)}
          >
            {doubles[0].metrics.doubles ? <Bars label={t.cards.doubles.chart} items={toBars(doubles, (p) => p.doubles, (p) => formatInt(p.doubles ?? 0))} /> : null}
          </Card>
          <Card
            title={t.cards.unanswered.title}
            result={totalUnanswered ? t.cards.unanswered.result(totalUnanswered) : t.cards.unanswered.none}
            how={t.cards.unanswered.how(criteria)}
          >
            {totalUnanswered ? (
              <>
                <AppText variant="small" tone="muted">{t.cards.unanswered.row}</AppText>
                <Bars label={t.cards.unanswered.chart} items={toBars(unanswered, (p) => p.unanswered, (p) => formatInt(p.unanswered ?? 0))} />
              </>
            ) : null}
          </Card>
        </>
      ) : null}

      {rows.length > 1 ? (
        <Card
          title={t.cards.ends.title}
          result={!conversations || !totalEnds ? t.panel.noData
            : isEven(ends, (p) => endShare(p.ends)) ? t.cards.ends.even
              : t.cards.ends.result(ends[0].name, formatPercent(endShare(ends[0].metrics.ends)))}
          how={t.cards.ends.how(criteria)}
        >
          <Bars label={t.cards.ends.chart} items={toBars(ends, (p) => p.ends, (p) => formatInt(p.ends), (p) => formatPercent(endShare(p.ends)))} />
        </Card>
      ) : null}
    </>
  );
}
