import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useStore, type LoadedAnalysis } from '@/store/provider';
import { isDefaultCriteria } from '@/store/settings';
import type { CardTheme } from '@/store/types';
import { useMetrics } from '@/store/use-analysis';
import { t } from '@/strings';
import { formatDate } from '@/strings/format';
import { AnalysisGate } from '@/ui/analysis-gate';
import { Button, Chip, Panel, ToggleRow } from '@/ui/controls';
import { periodFromParams, periodText } from '@/ui/panel/helpers';
import { Loading, Message, Screen } from '@/ui/screen';
import { SHARE_CARDS, ShareCard, type ShareCardKind } from '@/ui/share-card';
import { availableCards, sharePeople } from '@/ui/share-data';
import { AppText } from '@/ui/text';
import { CARD_PALETTES, useColors } from '@/ui/theme';
import { cardWidth, useCardShare } from '@/ui/use-card-share';

const PREVIEW = 252;

type Params = { id: string; from?: string; to?: string; card?: string };

export default function ShareScreen() {
  const { id, ...rest } = useLocalSearchParams<Params>();
  return <AnalysisGate id={id} title={t.share.title}>{(analysis) => <Share {...analysis} {...rest} />}</AnalysisGate>;
}

function Share({ summary, dataset, from, to, card: initial }: LoadedAnalysis & Omit<Params, 'id'>) {
  const colors = useColors();
  const { settings, updateSettings } = useStore();
  const period = periodFromParams({ from, to });
  const { metrics, insights, error } = useMetrics(dataset, period);
  const [kind, setKind] = useState<ShareCardKind>(SHARE_CARDS.find((k) => k === initial) ?? 'summary');
  const [hidden, setHidden] = useState(settings.hideNames);
  const { card, share, busy, failure } = useCardShare();

  if (error) return <Screen title={t.share.title}><Message title={t.common.genericError} body={t.common.computeError} /></Screen>;
  if (!metrics || !insights) return <Screen title={t.share.title}><Loading label={t.common.computing} hint={t.common.computingHint} /></Screen>;
  if (metrics.total === 0) return <Screen title={t.share.title}><Message title={t.period.emptyTitle} body={t.period.emptyBody} /></Screen>;

  const palette = CARD_PALETTES[settings.cardTheme];
  const kinds = availableCards(metrics, insights);
  const range = metrics.range ? t.home.range(formatDate(metrics.range.from), formatDate(metrics.range.to)) : '';
  const full = cardWidth();
  const scale = PREVIEW / full;

  return (
    <Screen
      title={t.share.title}
      footer={(
        <>
          {failure ? <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">{failure}</AppText> : null}
          <Button icon="share" label={busy ? t.share.preparing : t.share.button} onPress={share} busy={busy} />
        </>
      )}
    >
      <AppText variant="small" tone="muted">{t.share.choose}{period ? ` · ${periodText(period)}` : ''}</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 6 }}>
        {kinds.map((k) => <Chip key={k} label={t.share.cards[k]} selected={k === kind} onPress={() => setKind(k)} />)}
      </View>
      {!kinds.includes('interest') ? <AppText variant="small" tone="muted">{t.share.cards.interest}: {t.share.interestUnavailable}</AppText> : null}
      <View
        accessible accessibilityRole="image" accessibilityLabel={`${t.share.preview}: ${t.share.cards[kind]}`}
        style={{ alignSelf: 'center', width: PREVIEW, height: (PREVIEW * 16) / 9, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, marginVertical: 4 }}
      >
        <View style={{ width: full, height: (full * 16) / 9, transform: [{ scale }], transformOrigin: 'top left' }}>
          <ShareCard
            ref={card} kind={kind} palette={palette} metrics={metrics} insights={insights} people={sharePeople(dataset, metrics, insights, palette, hidden)}
            title={hidden ? null : summary.title} period={range} custom={!isDefaultCriteria(settings.criteria)} width={full}
          />
        </View>
      </View>
      <Panel style={{ gap: 8, paddingVertical: 10 }}>
        <AppText variant="strong">{t.options.cardTheme}</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 6 }}>
          {(Object.keys(CARD_PALETTES) as CardTheme[]).map((theme) => (
            <Chip
              key={theme} dot={CARD_PALETTES[theme].accent} label={t.options.cardThemes[theme]} selected={theme === settings.cardTheme}
              onPress={() => { updateSettings({ cardTheme: theme }).catch(() => undefined); }}
            />
          ))}
        </View>
        <ToggleRow label={t.share.hideNames} hint={hidden ? t.share.hideNamesHint : t.share.namesVisible} value={hidden} onChange={setHidden} />
        {kind === 'words' && hidden ? <AppText variant="small" tone="accentText">{t.share.wordsWarning}</AppText> : null}
      </Panel>
    </Screen>
  );
}
