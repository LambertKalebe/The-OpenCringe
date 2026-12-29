import { View } from 'react-native';

import type { Band } from '@/core/types';
import { t } from '@/strings';

import { AppText } from '../text';
import { useColors } from '../theme';

const BANDS: Band[] = ['distante', 'morno', 'presente', 'muito-presente'];

/** Régua de 0 a 100 dividida nas quatro faixas, com a faixa atual preenchida. */
export function BandScale({ score, band, color }: { score: number; band: Band; color: string }) {
  const colors = useColors();
  return (
    <View importantForAccessibility="no-hide-descendants" aria-hidden style={{ gap: 6 }}>
      <View style={{ height: 22, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 2 }}>
          {BANDS.map((b) => <View key={b} style={{ flex: 1, height: 10, borderRadius: 4, backgroundColor: b === band ? color : colors.raised }} />)}
        </View>
        <View
          style={{
            position: 'absolute', left: `${Math.min(98, Math.max(2, score))}%`, marginLeft: -5, width: 10, height: 22, borderRadius: 5,
            backgroundColor: colors.text, borderWidth: 2, borderColor: colors.surface,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {BANDS.map((b) => (
          <AppText key={b} variant="tiny" maxFontSizeMultiplier={1.2} tone={b === band ? 'text' : 'muted'} style={{ flex: 1, textAlign: 'center', fontWeight: b === band ? '700' : '400' }}>
            {t.interest.bands[b]}
          </AppText>
        ))}
      </View>
    </View>
  );
}

export function Meter({ score, color }: { score: number; color: string }) {
  const colors = useColors();
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.raised }}>
      <View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, Math.max(0, score))}%`, minWidth: score > 0 ? 8 : 0, backgroundColor: color }} />
    </View>
  );
}
