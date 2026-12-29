import { View } from 'react-native';

import type { AxisKey, HarmonyKey } from '@/core/insights';
import { STYLE_MINIMUM } from '@/core/insights/style';
import { t } from '@/strings';

import { Card } from '../card';
import { Meter } from '../charts/score';
import { Dot } from '../controls';
import { AppText } from '../text';
import { useColors } from '../theme';
import type { PersonRow } from './helpers';
import type { TabProps } from './summary-tab';

const MAX_PEOPLE = 12;
const AXES: AxisKey[] = ['pace', 'depth', 'initiative', 'curiosity', 'humour', 'warmth'];

export function StyleTab({ metrics, insights, rows }: TabProps) {
  const colors = useColors();
  const { harmony, awards, achievements, hasText, people } = insights;
  const order = rows.map((row, i) => ({ row, style: people[i].style })).sort((a, b) => b.row.metrics.messages - a.row.metrics.messages);
  const shown = (metrics.isGroup ? order : rows.map((row, i) => ({ row, style: people[i].style }))).filter((p) => p.style).slice(0, MAX_PEOPLE);
  const done = achievements.filter((a) => a.done).length;

  return (
    <>
      <Card title={t.style.title} result={shown.length ? t.style.pick : t.style.none(STYLE_MINIMUM)} how={t.style.how}>
        {!hasText && shown.length ? <AppText variant="small" tone="muted">{t.style.noWarmth}</AppText> : null}
      </Card>
      {shown.map(({ row, style }) => (style ? <PersonStyle key={row.look.id} row={row} style={style} /> : null))}

      {harmony ? (
        <Card title={t.harmony.title} result={harmony.status === 'ok' ? t.harmony.result(harmony.score) : t.harmony.insufficient} how={t.harmony.how}>
          {harmony.status === 'ok' ? (
            <>
              <View accessible accessibilityLabel={`${t.harmony.title}: ${t.interest.signalScore(harmony.score)}`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
                <AppText variant="hero">{harmony.score}</AppText>
                <AppText variant="heading" accessibilityRole="text">{t.interest.outOf}</AppText>
              </View>
              {harmony.parts.map((p) => <Scale key={p.key} label={t.harmony.parts[p.key satisfies HarmonyKey]} value={p.score} color={colors.accent} />)}
            </>
          ) : null}
        </Card>
      ) : null}

      {rows.length > 1 ? (
        <Card title={t.awards.title} result={awards.length ? t.awards.result(awards.length) : t.awards.none} how={t.awards.how}>
          {awards.map((a) => {
            const award = t.awards.list[a.key];
            const winner = rows[a.person];
            return (
              <View key={a.key} accessible accessibilityLabel={`${award.name}: ${winner.name}, ${award.value(a.value)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <AppText accessible={false} style={{ fontSize: 30, lineHeight: 38, width: 40, textAlign: 'center' }} maxFontSizeMultiplier={1.2}>{award.icon}</AppText>
                <View style={{ flex: 1 }}>
                  <AppText variant="strong">{award.name}</AppText>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <Dot color={winner.color} />
                    <AppText variant="small" style={{ flex: 1 }}>{winner.name}</AppText>
                  </View>
                  <AppText variant="small" tone="muted">{award.value(a.value)}</AppText>
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}

      <Card title={t.achievements.title} result={t.achievements.result(done, achievements.length)} how={t.achievements.how}>
        {achievements.map((a) => <Scale key={a.key} label={`${a.done ? '✓ ' : ''}${t.achievements.list[a.key]}`} value={a.progress * 100} color={a.done ? colors.second : colors.others} />)}
      </Card>
    </>
  );
}

function PersonStyle({ row, style }: { row: PersonRow; style: NonNullable<TabProps['insights']['people'][number]['style']> }) {
  const main = t.style.archetypes[style.main];
  return (
    <Card title={row.name} result={main.name} how={t.style.how}>
      <AppText tone="muted" style={{ marginTop: -8 }}>
        {main.body}{style.second ? ` ${t.style.also(t.style.archetypes[style.second].name)}.` : ''}
      </AppText>
      {AXES.map((axis) => {
        const value = style.axes[axis];
        return value === null ? null : <Scale key={axis} label={t.style.axes[axis]} value={value} color={row.color} />;
      })}
    </Card>
  );
}

function Scale({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${t.interest.signalScore(Math.round(value))}`} style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <AppText variant="small" style={{ flex: 1 }}>{label}</AppText>
        <AppText variant="small" tone="muted">{Math.round(value)}</AppText>
      </View>
      <Meter score={value} color={color} />
    </View>
  );
}
