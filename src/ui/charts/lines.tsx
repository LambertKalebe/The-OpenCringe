import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { t } from '@/strings';
import { formatMonth, formatMonthLong } from '@/strings/format';

import { TableToggle } from '../card';
import { AppText } from '../text';
import { useColors } from '../theme';
import { useWidth } from '../use-width';
import { Legend } from './split';

export interface LineSeries { key: string | number; name: string; color: string; /** null = mês sem dado */ values: (number | null)[] }

const HEIGHT = 140;
const PAD = 8;

/** Uma linha por pessoa. Meses sem dado abrem um buraco na linha em vez de virar zero. */
export function Lines({ months, series, format, summary }: { months: string[]; series: LineSeries[]; format(v: number): string; summary: string }) {
  const colors = useColors();
  const [width, onLayout] = useWidth();
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...series.flatMap((s) => s.values.map((v) => v ?? 0)));
  const x = (i: number) => PAD + (months.length > 1 ? (i / (months.length - 1)) * (width - PAD * 2) : (width - PAD * 2) / 2);
  const y = (v: number) => HEIGHT - PAD - (v / max) * (HEIGHT - PAD * 2);
  const path = (values: (number | null)[]) => values.reduce<string>((d, v, i) => (v === null ? d : `${d}${i > 0 && values[i - 1] !== null ? 'L' : 'M'}${x(i)} ${y(v)}`), '');

  return (
    <View style={{ gap: 10 }}>
      <Legend items={series} />
      {!table ? (
        <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={summary} style={{ gap: 4 }}>
          <AppText variant="tiny" tone="muted">{format(max)}</AppText>
          <View style={{ height: HEIGHT }}>
            {width > 0 ? (
              <Svg width={width} height={HEIGHT}>
                {[0, 0.5, 1].map((f) => <Line key={f} x1={0} x2={width} y1={y(max * f)} y2={y(max * f)} stroke={colors.line} strokeWidth={1} />)}
                {series.map((s) => <Path key={s.key} d={path(s.values)} stroke={s.color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" fill="none" />)}
                {series.map((s) => s.values.map((v, i) => (v !== null && (months.length <= 24 || (s.values[i - 1] ?? null) === null) ? <Circle key={`${s.key}-${i}`} cx={x(i)} cy={y(v)} r={4} fill={s.color} /> : null)))}
              </Svg>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <AppText variant="tiny" tone="muted">{formatMonth(months[0])}</AppText>
            <AppText variant="tiny" tone="muted">{formatMonth(months[months.length - 1])}</AppText>
          </View>
        </View>
      ) : (
        <ScrollView nestedScrollEnabled style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8 }}>
          {months.map((month, i) => (
            <View key={month} accessible>
              <AppText variant="small" style={{ fontWeight: '700' }}>{formatMonthLong(month)}</AppText>
              {series.map((s) => <AppText key={s.key} variant="small" tone="muted">{s.name}: {s.values[i] === null ? t.compare.none : format(s.values[i])}</AppText>)}
            </View>
          ))}
        </ScrollView>
      )}
      <TableToggle open={table} onToggle={() => setTable(!table)} />
    </View>
  );
}
