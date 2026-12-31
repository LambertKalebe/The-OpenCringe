import { useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { t } from '@/strings';
import { formatInt, weekdays, weekdaysShort } from '@/strings/format';

import { TableToggle } from '../card';
import { AppText } from '../text';
import { useColors } from '../theme';
import { useWidth } from '../use-width';

const ROW = 26;
const DAY_WIDTH = 34;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
/** semana começando na segunda */
const DAYS = [1, 2, 3, 4, 5, 6, 0];

export function Heatmap({ data, summary }: { data: number[][]; summary: string }) {
  const colors = useColors();
  const [width, onLayout] = useWidth();
  const [cell, setCell] = useState<{ row: number; hour: number } | null>(null);
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...data.flat());
  const size = Math.max(0, width - DAY_WIDTH) / 24;
  const color = (n: number) => colors.heat[n === 0 ? 0 : Math.max(1, Math.ceil((n / max) * (colors.heat.length - 1)))];

  const pick = ({ nativeEvent }: GestureResponderEvent) => {
    const hour = Math.min(23, Math.max(0, Math.floor(nativeEvent.locationX / size)));
    const row = Math.min(6, Math.max(0, Math.floor(nativeEvent.locationY / ROW)));
    setCell({ row, hour });
  };

  return (
    <View style={{ gap: 10 }}>
      <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={`${t.cards.heatmap.chart}. ${summary}`}>
        {size > 0 ? (
          <View style={{ flexDirection: 'row' }}>
            <View style={{ width: DAY_WIDTH }}>
              {DAYS.map((d) => (
                <View key={d} style={{ height: ROW, justifyContent: 'center' }}>
                  <AppText variant="tiny" tone="muted" maxFontSizeMultiplier={1.2}>{weekdaysShort()[d]}</AppText>
                </View>
              ))}
            </View>
            <View>
              <View style={{ width: size * 24, height: ROW * 7 }} onStartShouldSetResponder={() => true} onResponderRelease={pick}>
                <View pointerEvents="none">
                  <Svg width={size * 24} height={ROW * 7}>
                    {DAYS.map((d, row) => HOURS.map((hour) => (
                      <Rect key={`${d}-${hour}`} x={hour * size + 1} y={row * ROW + 1} width={size - 2} height={ROW - 2} rx={3} fill={color(data[d][hour])} />
                    )))}
                    {cell ? (
                      <Rect x={cell.hour * size} y={cell.row * ROW} width={size} height={ROW} rx={4} fill="none" stroke={colors.text} strokeWidth={2} />
                    ) : null}
                  </Svg>
                </View>
              </View>
              <View style={{ height: 20 }}>
                {[0, 6, 12, 18].map((hour) => (
                  <AppText key={hour} variant="tiny" tone="muted" maxFontSizeMultiplier={1.2} style={{ position: 'absolute', left: hour * size + 1, top: 3 }}>{hour}h</AppText>
                ))}
              </View>
            </View>
          </View>
        ) : <View style={{ height: ROW * 7 + 20 }} />}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible={false}>
        <AppText variant="tiny" tone="muted">{t.cards.heatmap.less}</AppText>
        {colors.heat.map((c) => <View key={c} style={{ width: 18, height: 10, borderRadius: 3, backgroundColor: c }} />)}
        <AppText variant="tiny" tone="muted">{t.cards.heatmap.more}</AppText>
      </View>
      <AppText variant="small" tone={cell ? 'text' : 'muted'} accessibilityLiveRegion="polite">
        {cell
          ? t.cards.heatmap.cell(weekdays()[DAYS[cell.row]], `${cell.hour}h`, t.common.messages(data[DAYS[cell.row]][cell.hour]))
          : t.panel.tapCell}
      </AppText>
      <TableToggle open={table} onToggle={() => setTable(!table)} />
      {table ? (
        <View style={{ gap: 6 }}>
          <Row cells={[t.cards.heatmap.day, ...t.cards.heatmap.parts]} head />
          {DAYS.map((d) => (
            <Row
              key={d}
              cells={[weekdaysShort()[d], ...[0, 6, 12, 18].map((from) => formatInt(data[d].slice(from, from + 6).reduce((a, b) => a + b, 0)))]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Row({ cells, head }: { cells: string[]; head?: boolean }) {
  return (
    <View accessible style={{ flexDirection: 'row' }}>
      {cells.map((text, i) => (
        <AppText
          key={i}
          variant={head ? 'tiny' : 'small'}
          tone={head || i === 0 ? 'muted' : 'text'}
          maxFontSizeMultiplier={1.3}
          style={{ flex: i === 0 ? 0.8 : 1, textAlign: i === 0 ? 'left' : 'right', fontVariant: ['tabular-nums'] }}
        >
          {text}
        </AppText>
      ))}
    </View>
  );
}
