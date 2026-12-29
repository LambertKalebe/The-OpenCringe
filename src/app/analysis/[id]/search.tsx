import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { listMonths } from '@/core/metrics';
import { foldText } from '@/core/signals';
import { normaliseEmoji } from '@/core/text';
import type { Dataset } from '@/core/types';
import type { LoadedAnalysis } from '@/store/provider';
import { t } from '@/strings';
import { formatInt, formatMonthLong } from '@/strings/format';
import { AnalysisGate } from '@/ui/analysis-gate';
import { Bars } from '@/ui/charts/bars';
import { Monthly } from '@/ui/charts/monthly';
import { Chip, Field, Panel } from '@/ui/controls';
import { personColor, personLooks } from '@/ui/people';
import { Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

export default function SearchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AnalysisGate id={id} title={t.search.title}>{(analysis) => <Search {...analysis} />}</AnalysisGate>;
}

const MAX_SIMILAR = 12;

function search(dataset: Dataset, query: string) {
  const wanted = foldText(query);
  const emoji = normaliseEmoji(query.trim());
  if (!wanted) return null;
  const people = dataset.participants.map(() => 0);
  const months = new Map<string, number[]>();
  const similar = new Map<string, number>();
  let total = 0;
  for (const row of dataset.terms) {
    const folded = foldText(row.term);
    if (folded === wanted || (row.type === 'emoji' && row.term === emoji)) {
      total += row.count;
      people[row.a] += row.count;
      const counts = months.get(row.month) ?? dataset.participants.map(() => 0);
      counts[row.a] += row.count;
      months.set(row.month, counts);
    } else if (row.type === 'word' && wanted.length >= 3 && folded.includes(wanted)) {
      similar.set(row.term, (similar.get(row.term) ?? 0) + row.count);
    }
  }
  return { total, people, months, similar: [...similar].sort((a, b) => b[1] - a[1]).slice(0, MAX_SIMILAR) };
}

function Search({ dataset }: LoadedAnalysis) {
  const colors = useColors();
  const [text, setText] = useState('');
  const term = text.trim();
  const found = useMemo(() => search(dataset, term), [dataset, term]);
  const looks = personLooks(dataset);
  const months = listMonths(dataset);
  const first = found?.total ? [...found.months.keys()].sort()[0] : null;
  const order = looks.map((_, i) => i).filter((i) => found?.people[i]);
  const result = found ? (found.total ? t.search.result(found.total, term) : t.search.none(term)) : null;

  return (
    <Screen title={t.search.title}>
      <Field label={t.search.label} placeholder={t.search.placeholder} value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} autoFocus maxLength={40} returnKeyType="search" />
      <AppText variant="small" tone="muted">{t.search.hint}</AppText>
      {result ? <AppText variant="title" accessibilityLiveRegion="polite">{result}</AppText> : null}
      {found?.total ? (
        <Panel>
          {first ? <AppText variant="small" tone="muted">{t.search.first(formatMonthLong(first))}</AppText> : null}
          <Bars
            key={term} label={t.search.chart}
            items={order.sort((a, b) => found.people[b] - found.people[a]).map((i) => ({
              key: looks[i].id, name: looks[i].name, color: personColor(looks[i], colors), value: found.people[i], label: formatInt(found.people[i]),
            }))}
          />
          {months.length > 1 ? (
            <Monthly
              months={months} summary={result ?? ''}
              series={order.map((i) => ({ key: looks[i].id, name: looks[i].name, color: personColor(looks[i], colors), values: months.map((m) => found.months.get(m)?.[i] ?? 0) }))}
            />
          ) : null}
        </Panel>
      ) : null}
      {found?.similar.length ? (
        <View>
          <AppText variant="small" tone="muted">{t.search.similar}</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 6 }}>
            {found.similar.map(([word, n]) => <Chip key={word} label={`${word} (${formatInt(n)})`} selected={false} onPress={() => setText(word)} />)}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}
