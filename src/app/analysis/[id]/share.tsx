import * as Sharing from 'expo-sharing';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PixelRatio, Platform, View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import { useStore, type LoadedAnalysis } from '@/store/provider';
import { isDefaultCriteria } from '@/store/settings';
import { useMetrics } from '@/store/use-analysis';
import { t } from '@/strings';
import { formatDate } from '@/strings/format';
import { AnalysisGate } from '@/ui/analysis-gate';
import { Button, Chip, Panel, ToggleRow } from '@/ui/controls';
import { periodFromParams, periodText, personRows, ranked } from '@/ui/panel/helpers';
import { Loading, Message, Screen } from '@/ui/screen';
import { SHARE_CARDS, ShareCard, type ShareCardKind } from '@/ui/share-card';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

const WIDTH = 1080;
const HEIGHT = 1920;
const PREVIEW = 252;

type Params = { id: string; from?: string; to?: string };

export default function ShareScreen() {
  const { id, from, to } = useLocalSearchParams<Params>();
  return <AnalysisGate id={id} title={t.share.title}>{(analysis) => <Share {...analysis} from={from} to={to} />}</AnalysisGate>;
}

const personLetter = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : String(i + 1));

function Share({ summary, dataset, from, to }: LoadedAnalysis & Omit<Params, 'id'>) {
  const colors = useColors();
  const { settings } = useStore();
  const period = periodFromParams({ from, to });
  const { metrics, error } = useMetrics(dataset, period);
  const [kind, setKind] = useState<ShareCardKind>('summary');
  const [hidden, setHidden] = useState(settings.hideNames);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const card = useRef<ComponentRef<typeof View>>(null);
  const file = useRef<string | null>(null);

  // O outro app pode ler o arquivo depois de o menu fechar: apagar só na próxima imagem ou ao sair.
  useEffect(() => () => {
    if (file.current) releaseCapture(file.current);
    file.current = null;
  }, []);

  if (error) return <Screen title={t.share.title}><Message title={t.common.genericError} body={t.common.computeError} /></Screen>;
  if (!metrics) return <Screen title={t.share.title}><Loading label={t.common.computing} hint={t.common.computingHint} /></Screen>;
  if (metrics.total === 0) return <Screen title={t.share.title}><Message title={t.period.emptyTitle} body={t.period.emptyBody} /></Screen>;

  const rows = personRows(dataset, metrics, colors);
  const people = (metrics.isGroup ? ranked(rows, (p) => p.messages) : rows).map((row, i) => ({
    id: row.look.id, color: row.color, metrics: row.metrics, name: hidden ? t.share.person(personLetter(i)) : row.metrics.name,
  }));
  const hasInterest = !metrics.isGroup && people.length === 2 && people.every((p) => p.metrics.interest?.status === 'ok');
  const range = metrics.range ? t.home.range(formatDate(metrics.range.from), formatDate(metrics.range.to)) : '';

  const share = async () => {
    setBusy(true);
    setFailure(null);
    try {
      if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
        setFailure(t.share.unavailable);
      } else {
        if (file.current) releaseCapture(file.current);
        file.current = null;
        const uri = await captureRef(card, { width: WIDTH, height: HEIGHT, format: 'png', result: 'tmpfile', fileName: 'opencringe-' });
        file.current = uri;
        await Sharing.shareAsync(uri.startsWith('file:') ? uri : `file://${uri}`, { mimeType: 'image/png', dialogTitle: t.share.dialog });
      }
    } catch {
      setFailure(t.share.failed);
    }
    setBusy(false);
  };

  // O cartão é desenhado já com 1080 px de largura e só encolhido na tela, para a imagem sair nítida.
  const full = WIDTH / PixelRatio.get();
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
        {SHARE_CARDS.filter((k) => k !== 'interest' || hasInterest).map((k) => (
          <Chip key={k} label={t.share.cards[k]} selected={k === kind} onPress={() => setKind(k)} />
        ))}
      </View>
      {!hasInterest ? <AppText variant="small" tone="muted">{t.share.cards.interest}: {t.share.interestUnavailable}</AppText> : null}
      <View
        accessible accessibilityRole="image" accessibilityLabel={`${t.share.preview}: ${t.share.cards[kind]}`}
        style={{ alignSelf: 'center', width: PREVIEW, height: (PREVIEW * 16) / 9, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, marginVertical: 4 }}
      >
        <View style={{ width: full, height: (full * 16) / 9, transform: [{ scale }], transformOrigin: 'top left' }}>
          <ShareCard ref={card} kind={kind} metrics={metrics} people={people} title={hidden ? null : summary.title} period={range} custom={!isDefaultCriteria(settings.criteria)} width={full} />
        </View>
      </View>
      <Panel style={{ gap: 8, paddingVertical: 10 }}>
        <ToggleRow label={t.share.hideNames} hint={hidden ? t.share.hideNamesHint : t.share.namesVisible} value={hidden} onChange={setHidden} />
        {kind === 'words' && hidden ? <AppText variant="small" tone="accentText">{t.share.wordsWarning}</AppText> : null}
      </Panel>
    </Screen>
  );
}
