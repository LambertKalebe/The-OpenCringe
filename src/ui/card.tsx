import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { t } from '@/strings';

import { Panel } from './controls';
import { Icon } from './icons';
import { AppText } from './text';
import { useColors } from './theme';

export function Card({ title, result, how, children, badge }: {
  title: string; result?: string | null; how: string; children?: ReactNode; badge?: string;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <Panel style={{ paddingBottom: 6 }}>
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4 }}>
          <AppText variant="small" tone="accentText" accessibilityRole="header" style={{ fontWeight: '700' }}>{title}</AppText>
          {badge ? (
            <View style={{ borderRadius: 8, backgroundColor: colors.raised, paddingHorizontal: 8, paddingVertical: 2 }}>
              <AppText variant="tiny" tone="muted">{badge}</AppText>
            </View>
          ) : null}
        </View>
        {result ? <AppText variant="heading" accessibilityRole="text" style={{ lineHeight: 25 }}>{result}</AppText> : null}
      </View>
      {children}
      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, marginTop: 4 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t.panel.how}: ${title}`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 }}
        >
          <AppText variant="small" tone="muted" style={{ flex: 1 }}>{t.panel.how}</AppText>
          <Icon name={open ? 'up' : 'down'} size={18} color={colors.muted} />
        </Pressable>
        {open ? <AppText variant="small" tone="muted" style={{ paddingBottom: 14 }}>{how}</AppText> : null}
      </View>
    </Panel>
  );
}

/** Alterna entre gráfico e números, para quem não consegue ler o gráfico. */
export function TableToggle({ open, onToggle }: { open: boolean; onToggle(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingRight: 16 }}>
      <AppText variant="small" tone="accentText" style={{ fontWeight: '700' }}>{open ? t.common.hideTable : t.common.showTable}</AppText>
    </Pressable>
  );
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 90 }} accessible accessibilityLabel={`${value} ${label}`}>
      <AppText variant="big" style={{ fontSize: 26, lineHeight: 31 }}>{value}</AppText>
      <AppText variant="small" tone="muted">{label}</AppText>
    </View>
  );
}
