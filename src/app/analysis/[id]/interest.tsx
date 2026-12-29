import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import type { InterestMissing } from '@/core/types';
import { useStore, type LoadedAnalysis } from '@/store/provider';
import { useMetrics } from '@/store/use-analysis';
import { t } from '@/strings';
import { AnalysisGate } from '@/ui/analysis-gate';
import { Card } from '@/ui/card';
import { BandScale, Meter } from '@/ui/charts/score';
import { Dot, Panel } from '@/ui/controls';
import { periodFromParams, periodText, personRows, type PersonRow } from '@/ui/panel/helpers';
import { Loading, Message, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

type Params = { id: string; from?: string; to?: string };

export default function InterestScreen() {
  const { id, from, to } = useLocalSearchParams<Params>();
  return (
    <AnalysisGate id={id} title={t.interest.title}>
      {(analysis) => <Interest {...analysis} from={from} to={to} />}
    </AnalysisGate>
  );
}

function Interest({ dataset, from, to }: LoadedAnalysis & Omit<Params, 'id'>) {
  const colors = useColors();
  const { settings: { criteria } } = useStore();
  const period = periodFromParams({ from, to });
  const { metrics, error } = useMetrics(dataset, period);

  const content = () => {
    if (error) return <Message title={t.common.genericError} body={t.common.computeError} />;
    if (!metrics) return <Loading label={t.common.computing} hint={t.common.computingHint} />;
    if (metrics.isGroup) return <Message title={t.interest.title} body={t.interest.group} />;
    const rows = personRows(dataset, metrics, colors);
    const missing = rows.map((r) => r.metrics.interest).find((i) => i?.status === 'insufficient');
    return (
      <>
        {period ? <AppText variant="small" tone="muted">{t.period.label}: {periodText(period)}</AppText> : null}
        {missing?.status === 'insufficient' ? <Insufficient missing={missing.missing} /> : rows.map((row) => <PersonScore key={row.look.id} row={row} />)}
        <Panel tone="raised" style={{ gap: 6 }}>
          <AppText variant="heading">{t.interest.noticeTitle}</AppText>
          <AppText variant="small">{t.interest.notice}</AppText>
        </Panel>
        <Card title={t.about.indexTitle} how={[t.cards.interest.how(criteria.weights), ...t.interest.rules, t.interest.minimum].join('\n\n')} />
      </>
    );
  };
  return <Screen title={t.interest.title}>{content()}</Screen>;
}

function PersonScore({ row }: { row: PersonRow }) {
  const colors = useColors();
  const { interest } = row.metrics;
  if (interest?.status !== 'ok') return null;
  const band = t.interest.bands[interest.band];
  return (
    <Panel style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Dot color={row.color} />
        <AppText variant="heading" style={{ flex: 1 }}>{row.name}</AppText>
      </View>
      <View accessible accessibilityLabel={t.interest.scoreA11y(row.name, interest.score, band)} style={{ flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', columnGap: 12 }}>
        <AppText variant="hero" style={{ fontSize: 76, lineHeight: 80, letterSpacing: -4 }}>{interest.score}</AppText>
        <View style={{ paddingBottom: 10, flexShrink: 1 }}>
          <AppText variant="heading" accessibilityRole="text" style={{ fontSize: 22, lineHeight: 27 }}>{band}</AppText>
          <AppText variant="small" tone="muted">{t.interest.outOf}</AppText>
        </View>
      </View>
      <BandScale score={interest.score} band={interest.band} color={row.color} />
      <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 2 }} />
      {interest.signals.map((s) => (
        <View
          key={s.key} accessible style={{ gap: 5 }}
          accessibilityLabel={`${t.interest.signals[s.key]}: ${t.interest.signalScore(Math.round(s.score))}. ${t.interest.raw[s.key](s.raw)}. ${t.interest.weight(s.weight)}`}
        >
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}>
              <AppText variant="strong">{t.interest.signals[s.key]}</AppText>
              <AppText variant="tiny" tone="muted">{t.interest.weight(s.weight)}</AppText>
            </View>
            <AppText variant="strong">{Math.round(s.score)}</AppText>
          </View>
          <Meter score={s.score} color={row.color} />
          <AppText variant="small" tone="muted">{t.interest.raw[s.key](s.raw)}</AppText>
        </View>
      ))}
    </Panel>
  );
}

function Insufficient({ missing }: { missing: InterestMissing[] }) {
  const colors = useColors();
  return (
    <Panel style={{ gap: 14 }}>
      <AppText variant="title">{t.interest.insufficientTitle}</AppText>
      <AppText tone="muted">{t.interest.insufficientBody}</AppText>
      {missing.map((m) => (
        <View key={m.what} accessible style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'baseline' }}>
            <AppText style={{ flex: 1 }}>{t.interest.missing[m.what]}</AppText>
            <AppText variant="strong">{t.interest.haveNeed(m.have, m.need)}</AppText>
          </View>
          <Meter score={(m.have / m.need) * 100} color={colors.accent} />
        </View>
      ))}
      <AppText variant="small" tone="muted">{t.interest.minimum}</AppText>
    </Panel>
  );
}
