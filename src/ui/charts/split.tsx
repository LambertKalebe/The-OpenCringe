import { View } from 'react-native';

import { Dot } from '../controls';
import { AppText } from '../text';

export interface SplitPart { key: string | number; name: string; share: number; percent: string; count: string; color: string }

export function SplitTrack({ parts, height = 16 }: { parts: Pick<SplitPart, 'key' | 'share' | 'color'>[]; height?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2, height }}>
      {parts.filter((p) => p.share > 0).map((p) => (
        <View key={p.key} style={{ flexGrow: p.share, flexBasis: 0, minWidth: 3, backgroundColor: p.color, borderRadius: Math.min(5, height / 2) }} />
      ))}
    </View>
  );
}

/** Duas pessoas frente a frente, com o número grande de cada lado. */
export function Versus({ parts, label }: { parts: SplitPart[]; label: string }) {
  return (
    <View accessibilityLabel={label} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}>
        {parts.map((p, i) => (
          <View key={p.key} accessible accessibilityLabel={`${p.name}: ${p.percent}, ${p.count}`} style={{ flex: 1, alignItems: i === 1 ? 'flex-end' : 'flex-start' }}>
            <AppText variant="big">{p.percent}</AppText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: '100%' }}>
              <Dot color={p.color} />
              <AppText variant="small" numberOfLines={2} style={{ flexShrink: 1, fontWeight: '600' }}>{p.name}</AppText>
            </View>
            <AppText variant="small" tone="muted" style={{ textAlign: i === 1 ? 'right' : 'left' }}>{p.count}</AppText>
          </View>
        ))}
      </View>
      <SplitTrack parts={parts} />
    </View>
  );
}

export function Legend({ items }: { items: { key: string | number; name: string; color: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
      {items.map((i) => (
        <View key={i.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' }}>
          <Dot color={i.color} />
          <AppText variant="small" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{i.name}</AppText>
        </View>
      ))}
    </View>
  );
}
