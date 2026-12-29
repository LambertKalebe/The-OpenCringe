import { t } from '@/strings';
import { ON_WEEKDAYS, formatMonthLong, formatPercent } from '@/strings/format';

import { Card } from '../card';
import { Bars } from '../charts/bars';
import { Heatmap } from '../charts/heatmap';
import { Monthly, type Series } from '../charts/monthly';
import { useColors } from '../theme';
import { ranked, sameShown, toBars } from './helpers';
import type { TabProps } from './summary-tab';

export function TimeTab({ metrics, rows }: TabProps) {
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
  const heatText = t.cards.heatmap.result(ON_WEEKDAYS[peak.day], `${peak.hour}h`);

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
    </>
  );
}
