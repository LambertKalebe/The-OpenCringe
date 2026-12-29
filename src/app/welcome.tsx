import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useImport } from '@/store/import-flow';
import { useStore } from '@/store/provider';
import { t } from '@/strings';
import { Button, Panel } from '@/ui/controls';
import { Icon } from '@/ui/icons';
import { Mascot } from '@/ui/mascot';
import { Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

export default function Welcome() {
  const colors = useColors();
  const router = useRouter();
  const { updateSettings } = useStore();
  const { incoming } = useImport();
  const [busy, setBusy] = useState(false);
  const waiting = incoming !== 'none';

  const start = async () => {
    setBusy(true);
    // Se não der para gravar, o app segue; as boas-vindas só aparecem de novo na próxima vez.
    await updateSettings({ onboarded: true }).catch(() => undefined);
    router.replace('/');
  };

  return (
    <Screen
      footer={(
        <>
          {waiting ? <AppText variant="small" accessibilityLiveRegion="polite">{t.welcome.incoming}</AppText> : null}
          <Button label={waiting ? t.welcome.startWithChat : t.welcome.start} onPress={start} busy={busy} />
        </>
      )}
    >
      <View style={{ flex: 1, justifyContent: 'center', gap: 16 }}>
        <Mascot size={128} />
        <AppText accessibilityRole="header" style={{ fontSize: 40, lineHeight: 44, fontWeight: '800', letterSpacing: -1.4, marginTop: 8 }} maxFontSizeMultiplier={1.35}>{t.welcome.title}</AppText>
        <AppText tone="muted">{t.welcome.body}</AppText>
        <Panel style={{ marginTop: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="lock" color={colors.second} />
            <AppText variant="heading" style={{ flex: 1 }}>{t.welcome.privacyTitle}</AppText>
          </View>
          {t.welcome.privacy.map((line) => <AppText key={line} variant="small" tone="muted">{line}</AppText>)}
        </Panel>
        <AppText variant="small" tone="muted">{t.welcome.honesty}</AppText>
      </View>
    </Screen>
  );
}
