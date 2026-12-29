import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { t } from '@/strings';

import { Dot } from '../controls';
import { AppText } from '../text';
import { useColors } from '../theme';

export interface BarItem {
  key: string | number;
  name: string;
  /** null = sem dado */
  value: number | null;
  label: string;
  note?: string;
  color: string;
}

const FIRST = 8;
const STEP = 30;

function Bar({ item, max, dot, bigName }: { item: BarItem; max: number; dot: boolean; bigName: boolean }) {
  const colors = useColors();
  const width = item.value === null || max <= 0 ? 0 : (item.value / max) * 100;
  return (
    <View accessible accessibilityLabel={`${item.name}: ${item.label}${item.note ? `, ${item.note}` : ''}`} style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {dot ? <Dot color={item.color} /> : null}
          <AppText variant={bigName ? 'title' : 'body'} accessibilityRole="text" numberOfLines={2} style={{ flexShrink: 1 }}>{item.name}</AppText>
        </View>
        <View style={{ alignItems: 'flex-end', flexShrink: 0, maxWidth: '55%' }}>
          <AppText variant="strong" style={{ textAlign: 'right' }}>{item.label}</AppText>
          {item.note ? <AppText variant="tiny" tone="muted" style={{ textAlign: 'right' }}>{item.note}</AppText> : null}
        </View>
      </View>
      <View style={{ height: 10, backgroundColor: colors.raised, borderTopRightRadius: 5, borderBottomRightRadius: 5 }}>
        {width > 0 ? (
          <View style={{ width: `${width}%`, minWidth: 4, height: 10, backgroundColor: item.color, borderTopRightRadius: 5, borderBottomRightRadius: 5 }} />
        ) : null}
      </View>
    </View>
  );
}

/** Barras deitadas com nome e valor sempre escritos. A lista cresce aos poucos em grupos grandes. */
export function Bars({ items, label, max, dot = true, bigName = false }: {
  items: BarItem[]; label: string; max?: number; dot?: boolean; bigName?: boolean;
}) {
  const [shown, setShown] = useState(FIRST);
  const top = max ?? Math.max(0, ...items.map((i) => i.value ?? 0));
  const left = items.length - shown;
  return (
    <View accessibilityLabel={label} style={{ gap: 12 }}>
      {items.slice(0, shown).map((item) => <Bar key={item.key} item={item} max={top} dot={dot} bigName={bigName} />)}
      {items.length > FIRST ? (
        <Pressable accessibilityRole="button" onPress={() => setShown(left > 0 ? shown + STEP : FIRST)} style={{ minHeight: 48, justifyContent: 'center' }}>
          <AppText variant="small" tone="accentText" style={{ fontWeight: '700' }}>{left > 0 ? t.common.seeMore(left) : t.common.seeLess}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
