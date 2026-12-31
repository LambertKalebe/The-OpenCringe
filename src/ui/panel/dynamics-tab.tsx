import { View } from 'react-native';

import { LONG_SILENCE_DAYS } from '@/core/insights';
import { t } from '@/strings';
import { formatDate, formatInt, formatMinutes, formatPercent } from '@/strings/format';

import { Card } from '../card';
import { Bars } from '../charts/bars';
import { SplitTrack, Versus } from '../charts/split';
import { AppText } from '../text';
import { useColors } from '../theme';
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

export function DynamicsTab({ metrics, insights, rows, criteria }: TabProps) {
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

      {rows.length > 1 ? <Buckets insights={insights} rows={rows} /> : null}
      {rows.length > 1 ? <Monologues insights={insights} rows={rows} /> : null}
      <Silences insights={insights} rows={rows} />
      {insights.replies ? <Matrix replies={insights.replies} rows={rows} /> : null}
    </>
  );
}

type Part = Pick<TabProps, 'insights' | 'rows'>;
const total = (list: number[]) => list.reduce((a, b) => a + b, 0);

function Buckets({ insights, rows }: Part) {
  const colors = useColors();
  const people = rows
    .map((row, i) => ({ row, buckets: insights.people[i].replyBuckets, all: total(insights.people[i].replyBuckets) }))
    .filter((p) => p.all > 0)
    .sort((a, b) => b.buckets[0] / b.all - a.buckets[0] / a.all)
    .slice(0, 8);
  const [first, second] = people;
  // Do mais rápido (cheio) ao mais lento (apagado), na escala do mapa de calor.
  const shades = [colors.heat[5], colors.heat[4], colors.heat[3], colors.heat[2], colors.heat[1]];
  const quick = first ? formatPercent(first.buckets[0] / first.all) : '';
  const tie = people.length === 2 && quick === formatPercent(second.buckets[0] / second.all);
  return (
    <Card title={t.extra.buckets.title} result={!first ? t.panel.noData : tie ? t.extra.buckets.same(quick) : t.extra.buckets.result(first.row.name, quick)} how={t.extra.buckets.how}>
      {people.map(({ row, buckets, all }) => (
        <View
          key={row.look.id} accessible style={{ gap: 6 }}
          accessibilityLabel={`${row.name}. ${buckets.map((n, i) => `${t.extra.buckets.labels[i]}: ${formatPercent(n / all)}`).join('. ')}`}
        >
          <AppText variant="small" style={{ fontWeight: '600' }}>{row.name}</AppText>
          <SplitTrack height={18} parts={buckets.map((n, i) => ({ key: i, share: n, color: shades[i] }))} />
        </View>
      ))}
      {first ? (
        <View style={{ gap: 4 }}>
          {t.extra.buckets.labels.map((label, i) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: shades[i] }} />
              <AppText variant="small" tone="muted" style={{ flex: 1 }}>{label}</AppText>
              <AppText variant="small">{people.slice(0, 2).map((p) => formatPercent(p.buckets[i] / p.all)).join(' · ')}</AppText>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function Monologues({ insights, rows }: Part) {
  const people = rows.map((row, i) => ({ row, run: insights.people[i].monologue })).filter((p) => p.run && p.run.count >= 5).sort((a, b) => (b.run?.count ?? 0) - (a.run?.count ?? 0));
  const top = people[0];
  return (
    <Card title={t.extra.monologue.title} result={top?.run ? t.extra.monologue.result(top.row.name, top.run.count, formatDate(top.run.ts)) : t.extra.monologue.none} how={t.extra.monologue.how}>
      {top ? (
        <Bars
          label={t.extra.monologue.chart}
          items={people.map(({ row, run }) => ({ key: row.look.id, name: row.name, color: row.color, value: run?.count ?? 0, label: formatInt(run?.count ?? 0), note: run ? formatDate(run.ts) : undefined }))}
        />
      ) : null}
    </Card>
  );
}

function Silences({ insights, rows }: Part) {
  const { count, longest } = insights.silences;
  const back = rows.map((row, i) => ({ row, n: insights.people[i].comebacks })).filter((p) => p.n > 0).sort((a, b) => b.n - a.n);
  return (
    <Card title={t.extra.silences.title} result={count ? t.extra.silences.result(count, LONG_SILENCE_DAYS) : t.extra.silences.none(LONG_SILENCE_DAYS)} how={t.extra.silences.how(LONG_SILENCE_DAYS)}>
      {longest.map((s) => (
        <View key={s.from} accessible style={{ gap: 1 }}>
          <AppText variant="strong">{formatMinutes((s.to - s.from) / 60_000)}</AppText>
          <AppText variant="small" tone="muted">{t.extra.silences.item(formatDate(s.from), formatDate(s.to))}. {t.extra.silences.broken(rows[s.brokenBy].name)}.</AppText>
        </View>
      ))}
      {count > 0 && rows.length > 1 ? (
        <>
          <AppText variant="small" tone="muted">{t.extra.silences.comebacks}</AppText>
          <Bars label={t.extra.silences.comebacks} items={back.map(({ row, n }) => ({ key: row.look.id, name: row.name, color: row.color, value: n, label: formatInt(n) }))} />
        </>
      ) : null}
    </Card>
  );
}

function Matrix({ replies, rows }: { replies: number[][]; rows: PersonRow[] }) {
  const pairs = replies.flatMap((to, a) => to.map((n, b) => ({ a, b, n }))).filter((p) => p.a !== p.b && p.n > 0).sort((x, y) => y.n - x.n).slice(0, 15);
  const top = pairs[0];
  if (!top) return null;
  return (
    <Card title={t.extra.matrix.title} badge={t.panel.approximate} result={t.extra.matrix.result(rows[top.a].name, rows[top.b].name)} how={t.extra.matrix.how}>
      <Bars
        label={t.extra.matrix.chart}
        items={pairs.map(({ a, b, n }) => ({ key: `${a}-${b}`, name: t.extra.matrix.pair(rows[a].name, rows[b].name), color: rows[b].color, value: n, label: formatInt(n) }))}
      />
    </Card>
  );
}
