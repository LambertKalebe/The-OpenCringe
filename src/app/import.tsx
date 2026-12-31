import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { pickSource } from '@/import/incoming';
import { useImport } from '@/store/import-flow';
import { t } from '@/strings';
import { formatPercent } from '@/strings/format';
import { Button } from '@/ui/controls';
import { Zigzag } from '@/ui/mascot';
import { Message, Screen, useGoBack } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';
import { useWidth } from '@/ui/use-width';

export default function Import() {
  const router = useRouter();
  const goBack = useGoBack();
  const { state, startPicked, retry } = useImport();
  const [picking, setPicking] = useState(false);

  const pick = async () => {
    if (picking) return;
    setPicking(true);
    try {
      const source = await pickSource();
      if (source) startPicked(source);
    } catch {
      router.dismissTo('/');
    }
    setPicking(false);
  };

  if (state.phase === 'ready') return <Redirect href="/review" />;
  if (state.phase === 'reading') return <Reading progress={state.progress} onCancel={goBack} />;
  if (state.phase === 'error') {
    const text = t.importing.errors[state.code];
    return (
      <Screen title={t.importing.title}>
        <Message
          title={text.title}
          body={state.message ? t.importing.shareErrors[state.message] : text.body}
          action={t.importing.chooseOther}
          onAction={pick}
          secondary={state.canRetry ? t.common.tryAgain : undefined}
          onSecondary={retry}
        />
        <Button kind="plain" icon="help" label={t.home.guide} onPress={() => router.push('/guide')} />
      </Screen>
    );
  }
  return (
    <Screen title={t.importing.title}>
      <Message title={t.importing.nothing} body={t.importing.nothingBody} action={t.home.import} onAction={pick} />
    </Screen>
  );
}

function Reading({ progress, onCancel }: { progress: number; onCancel(): void }) {
  const colors = useColors();
  const [width, onLayout] = useWidth();
  const percent = formatPercent(Math.floor(progress * 100) / 100);
  return (
    <Screen title={t.importing.title} footer={<Button kind="secondary" label={t.importing.cancel} onPress={onCancel} />}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
        <AppText style={{ fontSize: 88, lineHeight: 94, fontWeight: '800', letterSpacing: -4 }} maxFontSizeMultiplier={1.2} accessible={false}>{percent}</AppText>
        <View
          onLayout={onLayout} accessible accessibilityRole="progressbar" accessibilityLabel={t.importing.progressLabel}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} style={{ height: 26 }}
        >
          {width > 0 ? <Zigzag width={width} height={26} step={24} stroke={7} color={colors.accent} track={colors.raised} progress={progress} /> : null}
        </View>
        <AppText variant="title">{t.importing.reading}</AppText>
        <AppText tone="muted">{t.importing.readingHint}</AppText>
      </View>
    </Screen>
  );
}
