import { View } from 'react-native';

import { t } from '@/strings';
import { formatDate, formatMinutes, formatMonthLong, formatPercent, onWeekdays } from '@/strings/format';

import { Card } from '../card';
import { Bars } from '../charts/bars';
import { Heatmap } from '../charts/heatmap';
import { Lines } from '../charts/lines';
import { Monthly, type Series } from '../charts/monthly';
import { AppText } from '../text';
import { useColors } from '../theme';
import { ranked, sameShown, toBars } from './helpers';
import type { TabProps } from './summary-tab';

export function TimeTab({ metrics, insights, rows }: TabProps) {
  const colors = useColors();
  const { monthly, heatmap } = metrics;
  const totals = monthly.map((m) => m.counts.reduce((a, b) => a + b, 0));
  const best = totals.indexOf(Math.max(...totals));
  const monthText = (monthly.length === 1 ? t.cards.monthly.single : t.cards.monthly.result)(formatMonthLong(monthly[best].month), t.common.messages(totals[best]));

  const order = rows.map((_, i) => i).filter((i) => rows[i].look.slot !== null).sort((a, b) => (rows[a].look.slot ?? 0) - (rows[b].look.slot ?? 0));
  const rest = rows.map((_, i) => i).filter((i) => rows[i].look.slot === null);
  const series: Series[] = order.map((i) => ({ key: rows[i].look.id, name: rows[i].name, color: rows[i].color, values: monthly.map((m) => m.counts[i]) }));
  if (rest.length) series.push({ key: 'others', name: t.common.others, color: colors.others, values: monthly.map((m) => rest.reduce((sum, i) => sum + m.counts[i], 0)) });

  let peak = { day: 0, hour: 0, count: -1 };
  heatmap.forEach((hours, day) => hours.forEach((count, hour) => { if (count > peak.count) peak = { day, hour, count }; }));
  const heatText = t.cards.heatmap.result(onWeekdays()[peak.day], `${peak.hour}h`);

  const night = ranked(rows, (p) => p.nightShare);

  return (
    <>
      <Card title={t.cards.monthly.title} result={monthText} how={t.cards.monthly.how}>
        <Monthly months={monthly.map((m) => m.month)} series={series} summary={monthText} />
      </Card>
      <Card title={t.cards.heatmap.title} result={heatText} how={t.cards.heatmap.how}>
        <Heatmap data={heatmap} summary={heatText} />
      </Card>
      <Card
        title={t.cards.night.title}
        result={!(night[0].metrics.nightShare > 0) ? t.cards.night.none
          : sameShown(night, (p) => p.nightShare) ? t.cards.night.even(formatPercent(night[0].metrics.nightShare))
            : t.cards.night.result(night[0].name, formatPercent(night[0].metrics.nightShare))}
        how={t.cards.night.how}
      >
        {night[0].metrics.nightShare > 0 ? (
          <Bars label={t.cards.night.chart} items={toBars(night, (p) => p.nightShare, (p) => formatPercent(p.nightShare))} />
        ) : null}
      </Card>
      {rows.length > 1 && insights.pulse.length > 1 ? <ReplyPulse insights={insights} rows={rows} /> : null}
      <Milestones insights={insights} rows={rows} />
      <Typing insights={insights} rows={rows} />
    </>
  );
}

type Part = Pick<TabProps, 'insights' | 'rows'>;

function ReplyPulse({ insights: { pulse }, rows }: Part) {
  // Mais de quatro linhas juntas não dão para ler.
  const shown = rows.map((row, i) => ({ row, i })).sort((a, b) => b.row.metrics.messages - a.row.metrics.messages).slice(0, rows.length === 2 ? 2 : 4);
  let worst: { name: string; month: string; value: number } | null = null;
  for (const { row, i } of shown) {
    for (const m of pulse) {
      const value = m.replyMedian[i];
      if (value !== null && (!worst || value > worst.value)) worst = { name: row.name, month: m.month, value };
    }
  }
  const text = worst ? t.extra.pulse.result(worst.name, formatMonthLong(worst.month), formatMinutes(worst.value)) : t.extra.pulse.none;
  return (
    <Card title={t.extra.pulse.title} result={text} how={t.extra.pulse.how}>
      {worst ? (
        <Lines
          months={pulse.map((m) => m.month)} format={formatMinutes} summary={text}
          series={shown.map(({ row, i }) => ({ key: row.look.id, name: row.name, color: row.color, values: pulse.map((m) => m.replyMedian[i]) }))}
        />
      ) : null}
    </Card>
  );
}

function Milestones({ insights: { milestones, next }, rows }: Part) {
  return (
    <Card title={t.extra.milestones.title} result={next ? t.extra.milestones.result(next.n, next.days) : milestones.length ? null : t.extra.milestones.none} how={t.extra.milestones.how}>
      {milestones.map((m) => (
        <View key={m.n} accessible>
          <AppText variant="strong">{t.extra.milestones.row(m.n)}</AppText>
          <AppText variant="small" tone="muted">{t.extra.milestones.by(rows[m.a].name, formatDate(m.ts))}</AppText>
        </View>
      ))}
    </Card>
  );
}

function Typing({ insights, rows }: Part) {
  const people = rows.map((row, i) => ({ row, minutes: insights.people[i].typingMinutes })).filter((p) => p.minutes >= 1).sort((a, b) => b.minutes - a.minutes);
  if (!people.length) return null;
  return (
    <Card title={t.extra.typing.title} result={t.extra.typing.result(formatMinutes(people.reduce((sum, p) => sum + p.minutes, 0)))} how={t.extra.typing.how}>
      <Bars label={t.extra.typing.chart} items={people.map(({ row, minutes }) => ({ key: row.look.id, name: row.name, color: row.color, value: minutes, label: formatMinutes(minutes) }))} />
      <AppText variant="small" tone="muted">{t.extra.typing.reading(formatMinutes(insights.readingMinutes))}</AppText>
    </Card>
  );
}
