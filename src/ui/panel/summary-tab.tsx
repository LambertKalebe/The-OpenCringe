import { View, useWindowDimensions } from 'react-native';

import type { Insights } from '@/core/insights';
import type { Criteria, Metrics } from '@/core/types';
import { t } from '@/strings';
import { formatDate, formatDateLong, formatDecimal, formatInt, formatMinutes, formatPercent } from '@/strings/format';

import { Card, Stat } from '../card';
import { Bars } from '../charts/bars';
import { SplitTrack, Versus } from '../charts/split';
import { Dot, LinkRow, Panel } from '../controls';
import { AppText } from '../text';
import { useColors } from '../theme';
import { isEven, ranked, toBars, type PersonRow } from './helpers';

export interface TabProps { metrics: Metrics; insights: Insights; rows: PersonRow[]; criteria: Criteria }

export type HubTarget = 'story' | 'ai' | 'quiz' | 'search' | 'compare' | 'csv';
const HUB = [['story', 'play'], ['ai', 'spark'], ['quiz', 'quiz'], ['search', 'search'], ['compare', 'compare'], ['csv', 'table']] as const;

export function SummaryTab({ metrics, rows, criteria, onInterest, onOpen }: Omit<TabProps, 'insights'> & { onInterest(): void; onOpen(target: HubTarget): void }) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const { total, range, days, activeDays, conversations, streak, busiestDay, longestSilence, isGroup } = metrics;
  const byMessages = ranked(rows, (p) => p.messages);
  const top = byMessages[0];
  const slots = byMessages.filter((r) => r.look.slot !== null);
  const others = byMessages.filter((r) => r.look.slot === null).reduce((sum, r) => sum + r.metrics.share, 0);

  return (
    <>
      <Card title={t.cards.total.title} how={t.cards.total.how(criteria)}>
        <View accessible style={{ marginTop: -8 }}>
          <AppText variant="hero" adjustsFontSizeToFit numberOfLines={1}>{formatInt(total)}</AppText>
          <AppText variant="heading" accessibilityRole="text">{t.cards.total.unit(total)}</AppText>
          {range ? <AppText variant="small" tone="muted" style={{ marginTop: 4 }}>{t.home.range(formatDate(range.from), formatDate(range.to))}. {t.cards.total.result(days, activeDays)}</AppText> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          <Stat value={formatDecimal(days ? total / days : 0)} label={t.cards.total.perDay} />
          <Stat value={formatInt(conversations)} label={t.cards.total.conversations} />
        </View>
      </Card>

      <Panel style={{ gap: 0, paddingVertical: 12 }}>
        <AppText variant="heading" style={{ paddingVertical: 6 }}>{t.hub.title}</AppText>
        {HUB.map(([target, icon]) => <LinkRow key={target} icon={icon} label={t.hub[target]} hint={t.hub[`${target}Hint`]} onPress={() => onOpen(target)} />)}
      </Panel>

      {rows.length > 1 ? (
        <Card
          title={t.cards.division.title}
          result={!isGroup && isEven(byMessages, (p) => p.share) ? t.cards.division.even : t.cards.division.result(top.name, formatPercent(top.metrics.share))}
          how={t.cards.division.how}
        >
          {isGroup ? (
            <>
              <SplitTrack
                height={20}
                parts={[
                  ...slots.map((r) => ({ key: r.look.id, share: r.metrics.share, color: r.color })),
                  { key: 'others', share: others, color: colors.others },
                ]}
              />
              <Bars
                label={t.cards.division.chart}
                items={toBars(byMessages, (p) => p.messages, (p) => formatPercent(p.share), (p) => t.common.messages(p.messages))}
              />
            </>
          ) : (
            <Versus
              label={t.cards.division.chart}
              parts={rows.map((r) => ({
                key: r.look.id, name: r.name, share: r.metrics.share, percent: formatPercent(r.metrics.share), count: t.common.messages(r.metrics.messages), color: r.color,
              }))}
            />
          )}
        </Card>
      ) : null}

      {!isGroup && rows.length === 2 ? (
        <Card
          title={t.cards.interest.title}
          result={rows.some((r) => r.metrics.interest?.status === 'ok') ? t.cards.interest.result : t.cards.interest.insufficient}
          how={t.cards.interest.how(criteria.weights)}
        >
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            {rows.map((r) => (r.metrics.interest?.status === 'ok' ? (
              <View key={r.look.id} accessible accessibilityLabel={t.interest.scoreA11y(r.name, r.metrics.interest.score, t.interest.bands[r.metrics.interest.band])} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 124 * fontScale, gap: 2 }}>
                <AppText variant="big" style={{ fontSize: 44, lineHeight: 50 }}>{r.metrics.interest.score}</AppText>
                <AppText variant="strong">{t.interest.bands[r.metrics.interest.band]}</AppText>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <Dot color={r.color} />
                  <AppText variant="small" tone="muted" numberOfLines={2} style={{ flexShrink: 1 }}>{r.name}</AppText>
                </View>
              </View>
            ) : null))}
          </View>
          <LinkRow icon="compare" label={t.panel.openInterest} onPress={onInterest} />
        </Card>
      ) : null}

      {streak ? (
        <Card
          title={t.cards.streak.title}
          result={streak.days > 1 ? t.cards.streak.result(formatDate(streak.from), formatDate(streak.to)) : t.cards.streak.oneDay(formatDate(streak.from))}
          how={t.cards.streak.how}
        >
          <View accessible style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 }}>
            <AppText variant="hero">{formatInt(streak.days)}</AppText>
            <AppText variant="heading" accessibilityRole="text">{t.cards.streak.unit(streak.days)}</AppText>
          </View>
        </Card>
      ) : null}

      <Card title={t.cards.records.title} result={t.cards.records.result} how={t.cards.records.how}>
        <View style={{ gap: 16 }}>
          {busiestDay ? (
            <Record label={t.cards.records.busiest} value={t.common.messages(busiestDay.count)} detail={formatDateLong(busiestDay.day)} />
          ) : null}
          {longestSilence ? (
            <Record
              label={t.cards.records.silence}
              value={formatMinutes((longestSilence.to - longestSilence.from) / 60_000)}
              detail={t.cards.records.silenceRange(formatDate(longestSilence.from), formatDate(longestSilence.to))}
            />
          ) : null}
        </View>
      </Card>
    </>
  );
}

function Record({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <View accessible>
      <AppText variant="small" tone="muted">{label}</AppText>
      <AppText variant="big" style={{ fontSize: 28, lineHeight: 34 }}>{value}</AppText>
      <AppText variant="small" tone="muted">{detail}</AppText>
    </View>
  );
}
