import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { t } from '@/strings';
import { formatInt, formatMonth, formatMonthLong } from '@/strings/format';

import { TableToggle } from '../card';
import { AppText } from '../text';
import { useColors } from '../theme';
import { useWidth } from '../use-width';
import { Legend } from './split';

export interface Series { key: string | number; name: string; color: string; values: number[] }

const HEIGHT = 150;
const MIN_SLOT = 18;
const LABEL_WIDTH = 50;

/** Teto redondo que se divide em duas partes inteiras. */
function niceMax(value: number): number {
  if (value <= 2) return 2;
  const power = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10]) {
    const candidate = Math.round(step * power);
    if (candidate >= value && candidate % 2 === 0) return candidate;
  }
  return power * 10;
}

const topRounded = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(4, h, w / 2);
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
};

export function Monthly({ months, series, summary }: { months: string[]; series: Series[]; summary: string }) {
  const colors = useColors();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, onLayout] = useWidth();
  const [selected, setSelected] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  const totals = months.map((_, m) => series.reduce((sum, s) => sum + s.values[m], 0));
  const max = niceMax(Math.max(...totals));
  const axis = Math.max(28, formatInt(max).length * 8 + 6);
  const viewport = Math.max(0, width - axis);
  const slot = Math.max(MIN_SLOT, viewport / months.length);
  const plot = slot * months.length;
  const bar = Math.min(24, slot - (slot > 24 ? 8 : 4));
  const every = Math.ceil(LABEL_WIDTH / slot);
  const active = selected !== null && selected < months.length ? selected : null;
  const y = (value: number) => (value / max) * HEIGHT;

  const pick = ({ nativeEvent }: GestureResponderEvent) => {
    const index = Math.floor(nativeEvent.locationX / slot);
    if (index >= 0 && index < months.length) setSelected(index);
  };

  return (
    <View style={{ gap: 10 }}>
      {series.length > 1 ? <Legend items={series} /> : null}
      <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={`${t.cards.monthly.chart}. ${summary}`} style={{ flexDirection: 'row' }}>
        <View style={{ width: axis, height: HEIGHT + 10 }}>
          {[max, max / 2, 0].map((tick) => (
            <AppText key={tick} variant="tiny" tone="muted" maxFontSizeMultiplier={1.15} style={{ position: 'absolute', right: 8, top: 10 + HEIGHT - y(tick) - 8, fontVariant: ['tabular-nums'] }}>
              {formatInt(tick)}
            </AppText>
          ))}
        </View>
        {viewport > 0 ? (
          <ScrollView
            ref={scroll}
            horizontal
            scrollEnabled={plot > viewport + 1}
            showsHorizontalScrollIndicator={plot > viewport + 1}
            onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
          >
            <View>
              <View style={{ width: plot, height: HEIGHT + 10 }} onStartShouldSetResponder={() => true} onResponderRelease={pick}>
                <View pointerEvents="none">
                  <Svg width={plot} height={HEIGHT + 10}>
                    {[0, max / 2, max].map((tick) => (
                      <Rect key={tick} x={0} y={10 + HEIGHT - y(tick) - (tick === 0 ? 1 : 0)} width={plot} height={1} fill={colors.line} />
                    ))}
                    {active !== null ? <Rect x={active * slot} y={10} width={slot} height={HEIGHT} rx={4} fill={colors.raised} /> : null}
                    {months.map((month, m) => {
                      const visible = series.filter((s) => s.values[m] > 0);
                      const x = m * slot + (slot - bar) / 2;
                      const bases = visible.map((_, i) => visible.slice(0, i).reduce((sum, s) => sum + s.values[m], 0));
                      return visible.map((s, i) => {
                        const last = i === visible.length - 1;
                        const height = Math.max(1, y(s.values[m]) - (last ? 0 : 2));
                        const top = 10 + HEIGHT - y(bases[i] + s.values[m]) + (last ? 0 : 2);
                        return last
                          ? <Path key={`${month}-${s.key}`} d={topRounded(x, top, bar, height)} fill={s.color} />
                          : <Rect key={`${month}-${s.key}`} x={x} y={top} width={bar} height={height} fill={s.color} />;
                      });
                    })}
                  </Svg>
                </View>
              </View>
              <View style={{ width: plot, height: 22 }}>
                {months.map((month, m) => ((months.length - 1 - m) % every === 0 && (m + 0.5) * slot >= LABEL_WIDTH / 2 - 8 ? (
                  <AppText
                    key={month}
                    variant="tiny"
                    tone="muted"
                    maxFontSizeMultiplier={1.15}
                    numberOfLines={1}
                    style={{
                      position: 'absolute', top: 4, width: LABEL_WIDTH, textAlign: 'center',
                      left: Math.min(plot - LABEL_WIDTH, Math.max(0, (m + 0.5) * slot - LABEL_WIDTH / 2)),
                    }}
                  >
                    {formatMonth(month)}
                  </AppText>
                ) : null))}
              </View>
            </View>
          </ScrollView>
        ) : <View style={{ height: HEIGHT + 32 }} />}
      </View>
      <AppText variant="small" tone={active === null ? 'muted' : 'text'} accessibilityLiveRegion="polite">
        {active === null
          ? t.panel.tapBar
          : `${formatMonthLong(months[active])}: ${t.common.messages(totals[active])}${series.length > 1 ? ` (${series.filter((s) => s.values[active] > 0).map((s) => `${s.name} ${formatInt(s.values[active])}`).join(', ')})` : ''}`}
      </AppText>
      <TableToggle open={table} onToggle={() => setTable(!table)} />
      {table ? (
        <View style={{ gap: 8 }}>
          {months.map((month, m) => (
            <View key={month} accessible style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <AppText variant="small" style={{ fontWeight: '700' }}>{formatMonthLong(month)}</AppText>
                <AppText variant="small" style={{ fontVariant: ['tabular-nums'], fontWeight: '700' }}>{formatInt(totals[m])}</AppText>
              </View>
              {series.length > 1 ? (
                <AppText variant="small" tone="muted">{series.map((s) => `${s.name}: ${formatInt(s.values[m])}`).join('  ·  ')}</AppText>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
