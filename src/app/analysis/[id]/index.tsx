import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { metricsToCsv } from '@/backup/csv';
import { shareText } from '@/backup/files';
import { listMonths } from '@/core/metrics';
import type { Period } from '@/core/types';
import type { LoadedAnalysis } from '@/store/provider';
import { useStore } from '@/store/provider';
import { useMetrics } from '@/store/use-analysis';
import { t } from '@/strings';
import { AnalysisGate } from '@/ui/analysis-gate';
import { IconButton } from '@/ui/controls';
import { DynamicsTab } from '@/ui/panel/dynamics-tab';
import { personRows } from '@/ui/panel/helpers';
import { LanguageTab } from '@/ui/panel/language-tab';
import { PeriodFilter } from '@/ui/panel/period-filter';
import { SignalsTab } from '@/ui/panel/signals-tab';
import { StyleTab } from '@/ui/panel/style-tab';
import { SummaryTab, type HubTarget } from '@/ui/panel/summary-tab';
import { TimeTab } from '@/ui/panel/time-tab';
import { Loading, Message, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { MAX_WIDTH, useColors } from '@/ui/theme';

type Tab = keyof typeof t.panel.tabs;
const TABS: Tab[] = ['summary', 'signals', 'style', 'dynamics', 'time', 'language'];

export default function AnalysisScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AnalysisGate id={id} title="">{(analysis) => <PanelScreen key={id} {...analysis} />}</AnalysisGate>;
}

function PanelScreen({ summary, dataset }: LoadedAnalysis) {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { settings: { criteria } } = useStore();
  const [tab, setTab] = useState<Tab>('summary');
  const [period, setPeriod] = useState<Period | null>(null);
  const { metrics, insights, stale, error } = useMetrics(dataset, period);
  const months = listMonths(dataset);
  const params = { id: String(summary.id), ...(period ?? {}) };

  const [csvFailed, setCsvFailed] = useState(false);

  const open = async (target: HubTarget) => {
    if (target !== 'csv') {
      router.push({ pathname: `/analysis/[id]/${target}`, params: target === 'compare' ? { id: params.id } : params });
      return;
    }
    if (!metrics || !insights) return;
    setCsvFailed(false);
    try {
      await shareText('opencringe-dados.csv', metricsToCsv(metrics, insights, metrics.people.map((p) => p.name)), 'text/csv');
    } catch {
      setCsvFailed(true);
    }
  };

  const content = () => {
    if (error) return <Message title={t.common.genericError} body={t.common.computeError} action={t.common.goHome} onAction={() => router.dismissTo('/')} />;
    if (!metrics || !insights) return <Loading label={t.common.computing} hint={t.common.computingHint} />;
    if (metrics.total === 0) return <Message title={t.period.emptyTitle} body={t.period.emptyBody} mascot={false} action={t.period.all} onAction={() => setPeriod(null)} />;
    const rows = personRows(dataset, metrics, colors);
    const props = { metrics, insights, rows, criteria };
    switch (tab) {
      case 'summary': return (
        <>
          <SummaryTab {...props} onInterest={() => router.push({ pathname: '/analysis/[id]/interest', params })} onOpen={(target) => { void open(target); }} />
          {csvFailed ? <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">{t.hub.csvError}</AppText> : null}
        </>
      );
      case 'signals': return <SignalsTab {...props} />;
      case 'style': return <StyleTab {...props} />;
      case 'dynamics': return <DynamicsTab {...props} />;
      case 'time': return <TimeTab {...props} />;
      case 'language': return <LanguageTab {...props} />;
    }
  };

  return (
    <Screen
      title={summary.title}
      scroll={false}
      actions={(
        <>
          <IconButton icon="compare" label={t.panel.compare} onPress={() => router.push({ pathname: '/analysis/[id]/compare', params: { id: params.id } })} />
          <IconButton icon="share" label={t.panel.share} onPress={() => router.push({ pathname: '/analysis/[id]/share', params })} />
        </>
      )}
      top={(
        <View>
          <TabBar value={tab} onChange={setTab} />
          <View style={{ paddingVertical: 4 }}><PeriodFilter months={months} value={period} onChange={setPeriod} /></View>
        </View>
      )}
    >
      <ScrollView
        key={tab}
        accessibilityState={{ busy: stale }}
        style={{ opacity: stale && metrics ? 0.45 : 1 }}
        contentContainerStyle={{ flexGrow: 1, padding: 16, paddingTop: 4, paddingBottom: insets.bottom + 28, gap: 14 }}
      >
        {content()}
      </ScrollView>
    </Screen>
  );
}

function TabBar({ value, onChange }: { value: Tab; onChange(tab: Tab): void }) {
  const colors = useColors();
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist"
        style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 8 }}
      >
        {TABS.map((tab) => {
          const selected = tab === value;
          return (
            <Pressable
              key={tab} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => onChange(tab)}
              style={{ flexGrow: 1, minHeight: 48, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: selected ? colors.accent : 'transparent' }}
            >
              <AppText tone={selected ? 'text' : 'muted'} numberOfLines={1} maxFontSizeMultiplier={1.5} style={{ fontSize: 15, fontWeight: selected ? '700' : '500' }}>{t.panel.tabs[tab]}</AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
