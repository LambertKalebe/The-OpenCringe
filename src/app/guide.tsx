import { View } from 'react-native';

import { t } from '@/strings';
import { Panel } from '@/ui/controls';
import { Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

export default function Guide() {
  const colors = useColors();
  const notes = [
    [t.guide.blockedTitle, t.guide.blockedBody],
    [t.guide.partialTitle, t.guide.partialBody],
    [t.guide.respectTitle, t.guide.respectBody],
  ];
  return (
    <Screen title={t.guide.title}>
      <AppText tone="muted">{t.guide.intro}</AppText>
      <View style={{ marginVertical: 8 }}>
        {t.guide.steps.map((step, i) => (
          <View key={step.title} accessible style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ alignItems: 'center', width: 34 }}>
              <AppText variant="big" tone="accentText" maxFontSizeMultiplier={1.2}>{i + 1}</AppText>
              {i < t.guide.steps.length - 1 ? <View style={{ flex: 1, width: 2, minHeight: 12, backgroundColor: colors.line, marginVertical: 4 }} /> : null}
            </View>
            <View style={{ flex: 1, paddingTop: 7, paddingBottom: 18, gap: 2 }}>
              <AppText variant="heading" accessibilityRole="text">{step.title}</AppText>
              <AppText variant="small" tone="muted">{step.body}</AppText>
            </View>
          </View>
        ))}
      </View>
      {notes.map(([title, body]) => (
        <Panel key={title} style={{ gap: 6 }}>
          <AppText variant="heading">{title}</AppText>
          <AppText variant="small" tone="muted">{body}</AppText>
        </Panel>
      ))}
    </Screen>
  );
}
