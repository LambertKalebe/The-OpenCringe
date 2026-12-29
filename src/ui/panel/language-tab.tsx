import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { EventRow, TermItem } from '@/core/types';
import { t } from '@/strings';
import { formatDateLong, formatInt, formatPercent } from '@/strings/format';

import { Card, Stat } from '../card';
import { Bars, type BarItem } from '../charts/bars';
import { Legend, SplitTrack } from '../charts/split';
import { Chip } from '../controls';
import { AppText } from '../text';
import { useColors } from '../theme';
import { ranked, sameShown, toBars, type PersonRow } from './helpers';
import type { TabProps } from './summary-tab';

const MAX_CHIPS = 30;

function PersonPicker({ rows, value, onChange }: { rows: PersonRow[]; value: number; onChange(id: number): void }) {
  if (rows.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ gap: 4, paddingHorizontal: 18 }}>
      {rows.slice(0, MAX_CHIPS).map((r) => (
        <Chip key={r.look.id} label={r.name} dot={r.color} selected={r.look.id === value} onPress={() => onChange(r.look.id)} />
      ))}
    </ScrollView>
  );
}

export function LanguageTab({ metrics, rows }: TabProps) {
  const colors = useColors();
  const byMessages = ranked(rows, (p) => p.messages);
  const [person, setPerson] = useState(byMessages[0].look.id);
  const current = rows.find((r) => r.look.id === person) ?? byMessages[0];
  const { topWords, topEmojis } = current.metrics;
  const terms = (items: TermItem[]): BarItem[] => items.map((w) => ({ key: w.term, name: w.term, value: w.count, label: formatInt(w.count), color: current.color }));

  const laughShare = (r: PersonRow['metrics']) => (r.messages ? r.laughs / r.messages : 0);
  const laughs = ranked(rows, laughShare);
  const questions = ranked(rows, (p) => p.questionShare);
  const deleted = ranked(rows, (p) => p.kinds.deleted);
  const totalDeleted = rows.reduce((sum, r) => sum + r.metrics.kinds.deleted, 0);
  const links = rows.reduce((sum, r) => sum + r.metrics.withLinks, 0);

  const kinds = (Object.keys(t.cards.kinds.labels) as EventRow['kind'][])
    .map((kind) => ({ kind, total: rows.reduce((sum, r) => sum + r.metrics.kinds[kind], 0) }))
    .filter((k) => k.total > 0)
    .sort((a, b) => b.total - a.total);
  const text = kinds.find((k) => k.kind === 'text')?.total ?? 0;

  const longest = rows.filter((r) => r.metrics.longest).sort((a, b) => (b.metrics.longest?.chars ?? 0) - (a.metrics.longest?.chars ?? 0))[0];

  return (
    <>
      <Card
        title={t.cards.words.title}
        result={topWords[0] ? t.cards.words.result(current.name, topWords[0].term, topWords[0].count) : t.cards.words.none(current.name)}
        how={t.cards.words.how}
      >
        <PersonPicker rows={byMessages} value={current.look.id} onChange={setPerson} />
        {topWords.length ? <Bars key={person} label={t.cards.words.chart} dot={false} items={terms(topWords)} /> : null}
      </Card>

      <Card
        title={t.cards.emojis.title}
        result={topEmojis[0] ? t.cards.emojis.result(current.name, topEmojis[0].term, topEmojis[0].count) : t.cards.emojis.none(current.name)}
        how={t.cards.emojis.how}
      >
        <PersonPicker rows={byMessages} value={current.look.id} onChange={setPerson} />
        {topEmojis.length ? <Bars key={person} label={t.cards.emojis.chart} dot={false} bigName items={terms(topEmojis)} /> : null}
      </Card>

      <Card
        title={t.cards.laughs.title}
        result={!laughs[0].metrics.laughs ? t.cards.laughs.none
          : sameShown(laughs, laughShare) ? t.cards.laughs.even(formatPercent(laughShare(laughs[0].metrics)))
            : t.cards.laughs.result(laughs[0].name, formatPercent(laughShare(laughs[0].metrics)))}
        how={t.cards.laughs.how}
      >
        {laughs[0].metrics.laughs ? (
          <Bars label={t.cards.laughs.chart} items={toBars(laughs, laughShare, (p) => formatPercent(laughShare(p)), (p) => t.common.messages(p.laughs))} />
        ) : null}
      </Card>

      <Card
        title={t.cards.questions.title}
        result={!questions[0].metrics.questionTurns ? t.cards.questions.none
          : sameShown(questions, (p) => p.questionShare) ? t.cards.questions.even(formatPercent(questions[0].metrics.questionShare))
            : t.cards.questions.result(questions[0].name, formatPercent(questions[0].metrics.questionShare))}
        how={t.cards.questions.how}
      >
        {questions[0].metrics.questionTurns ? (
          <Bars label={t.cards.questions.chart} items={toBars(questions, (p) => p.questionShare, (p) => formatPercent(p.questionShare))} />
        ) : null}
      </Card>

      <Card title={t.cards.kinds.title} result={t.cards.kinds.result(formatPercent(metrics.total ? text / metrics.total : 0))} how={t.cards.kinds.how}>
        {metrics.isGroup ? (
          <Bars
            label={t.cards.kinds.chart} dot={false}
            items={kinds.map((k) => ({ key: k.kind, name: t.cards.kinds.labels[k.kind], value: k.total, label: formatInt(k.total), note: formatPercent(k.total / metrics.total), color: colors.accent }))}
          />
        ) : (
          <View style={{ gap: 12 }} accessibilityLabel={t.cards.kinds.chart}>
            <Legend items={rows.map((r) => ({ key: r.look.id, name: r.name, color: r.color }))} />
            {kinds.map((k) => (
              <View
                key={k.kind} accessible style={{ gap: 5 }}
                accessibilityLabel={`${t.cards.kinds.labels[k.kind]}: ${formatInt(k.total)}. ${rows.map((r) => `${r.name}, ${formatInt(r.metrics.kinds[k.kind])}`).join('. ')}`}
              >
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
                  <AppText style={{ flex: 1 }}>{t.cards.kinds.labels[k.kind]}</AppText>
                  <AppText variant="tiny" tone="muted">{rows.map((r) => formatInt(r.metrics.kinds[k.kind])).join(' + ')}</AppText>
                  <AppText variant="strong">{formatInt(k.total)}</AppText>
                </View>
                <View style={{ width: `${Math.max(2, (k.total / kinds[0].total) * 100)}%` }}>
                  <SplitTrack height={10} parts={rows.map((r) => ({ key: r.look.id, share: r.metrics.kinds[k.kind], color: r.color }))} />
                </View>
              </View>
            ))}
          </View>
        )}
        {links > 0 ? <AppText variant="small" tone="muted">{t.cards.kinds.links(links)}</AppText> : null}
      </Card>

      <Card title={t.cards.deleted.title} result={totalDeleted ? t.cards.deleted.result(totalDeleted) : t.cards.deleted.none} how={t.cards.deleted.how}>
        {totalDeleted ? <Bars label={t.cards.deleted.chart} items={toBars(deleted, (p) => p.kinds.deleted, (p) => formatInt(p.kinds.deleted))} /> : null}
      </Card>

      <Card
        title={t.cards.longest.title}
        result={longest?.metrics.longest ? t.cards.longest.result(longest.name, formatDateLong(longest.metrics.longest.ts)) : t.cards.longest.none}
        how={t.cards.longest.how}
      >
        {longest?.metrics.longest ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            <Stat value={formatInt(longest.metrics.longest.words)} label={t.cards.longest.wordUnit(longest.metrics.longest.words)} />
            <Stat value={formatInt(longest.metrics.longest.chars)} label={t.cards.longest.unit} />
          </View>
        ) : null}
      </Card>
    </>
  );
}
