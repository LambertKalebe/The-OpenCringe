import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore, type LoadedAnalysis } from '@/store/provider';
import { isDefaultCriteria } from '@/store/settings';
import { useMetrics } from '@/store/use-analysis';
import { t } from '@/strings';
import { formatDate } from '@/strings/format';
import { AnalysisGate } from '@/ui/analysis-gate';
import { Button, IconButton } from '@/ui/controls';
import { periodFromParams } from '@/ui/panel/helpers';
import { Loading, Message, Screen, useGoBack } from '@/ui/screen';
import { ShareCard } from '@/ui/share-card';
import { availableCards, sharePeople } from '@/ui/share-data';
import { AppText } from '@/ui/text';
import { CARD_PALETTES } from '@/ui/theme';
import { cardWidth, useCardShare } from '@/ui/use-card-share';

type Params = { id: string; from?: string; to?: string };

export default function StoryScreen() {
  const { id, from, to } = useLocalSearchParams<Params>();
  return <AnalysisGate id={id} title={t.story.title}>{(analysis) => <Story {...analysis} from={from} to={to} />}</AnalysisGate>;
}

/** Os cards em sequência. Toque na direita avança, na esquerda volta, como nos stories. */
function Story({ summary, dataset, from, to }: LoadedAnalysis & Omit<Params, 'id'>) {
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const { settings } = useStore();
  const { metrics, insights, error } = useMetrics(dataset, periodFromParams({ from, to }));
  const [index, setIndex] = useState(0);
  const { card, share, busy, failure } = useCardShare();

  if (error) return <Screen title={t.story.title}><Message title={t.common.genericError} body={t.common.computeError} /></Screen>;
  if (!metrics || !insights) return <Screen title={t.story.title}><Loading label={t.common.computing} hint={t.common.computingHint} /></Screen>;
  if (metrics.total === 0) return <Screen title={t.story.title}><Message title={t.period.emptyTitle} body={t.period.emptyBody} /></Screen>;

  const palette = CARD_PALETTES[settings.cardTheme];
  const kinds = availableCards(metrics, insights);
  const kind = kinds[Math.min(index, kinds.length - 1)];
  const last = index >= kinds.length - 1;
  const full = cardWidth();
  const width = Math.max(180, Math.min(window.width - 16, ((window.height - insets.top - insets.bottom - 150) * 9) / 16));
  const range = metrics.range ? t.home.range(formatDate(metrics.range.from), formatDate(metrics.range.to)) : '';
  const go = (step: 1 | -1) => {
    if (step === 1 && last) goBack();
    else setIndex(Math.max(0, index + step));
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#0D0A18', paddingTop: insets.top, paddingBottom: insets.bottom + 8, alignItems: 'center' }}>
      <View style={{ width, flexDirection: 'row', gap: 4, paddingTop: 10 }} accessible accessibilityLabel={t.story.position(index + 1, kinds.length)}>
        {kinds.map((k, i) => <View key={k} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= index ? '#FFF4EA' : '#4A4168' }} />)}
      </View>
      <View style={{ width, flexDirection: 'row', alignItems: 'center' }}>
        <AppText variant="strong" style={{ flex: 1, color: '#FFF4EA' }}>{t.story.title}</AppText>
        <IconButton icon="close" label={t.common.close} color="#FFF4EA" onPress={goBack} />
      </View>
      <View style={{ width, height: (width * 16) / 9, borderRadius: 18, overflow: 'hidden' }}>
        <View style={{ width: full, height: (full * 16) / 9, transform: [{ scale: width / full }], transformOrigin: 'top left' }}>
          <ShareCard
            ref={card} kind={kind} palette={palette} metrics={metrics} insights={insights} people={sharePeople(dataset, metrics, insights, palette, settings.hideNames)}
            title={settings.hideNames ? null : summary.title} period={range} custom={!isDefaultCriteria(settings.criteria)} width={full}
          />
        </View>
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.story.previous} onPress={() => go(-1)} style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={last ? t.common.close : t.story.next} onPress={() => go(1)} style={{ flex: 2 }} />
        </View>
      </View>
      <View style={{ flex: 1, justifyContent: 'center', width }}>
        {failure ? <AppText variant="small" accessibilityLiveRegion="polite" style={{ color: '#FF9C9C', textAlign: 'center' }}>{failure}</AppText> : null}
        <Button icon="share" label={busy ? t.share.preparing : t.story.share} busy={busy} onPress={share} />
      </View>
    </View>
  );
}
