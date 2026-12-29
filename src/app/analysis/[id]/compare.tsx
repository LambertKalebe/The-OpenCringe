import { useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { listMonths } from '@/core/metrics';
import type { Period } from '@/core/types';
import type { LoadedAnalysis } from '@/store/provider';
import { useMetrics } from '@/store/use-analysis';
import { t } from '@/strings';
import { formatDecimal, formatInt, formatMinutes, formatMonth, formatPercent, monthFromIndex, monthIndex } from '@/strings/format';
import { AnalysisGate } from '@/ui/analysis-gate';
import { Dot, Panel } from '@/ui/controls';
import { Icon } from '@/ui/icons';
import { periodText, personRows, ranked } from '@/ui/panel/helpers';
import { PeriodSheet } from '@/ui/panel/period-filter';
import { Loading, Message, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

const MAX_PEOPLE = 8;

export default function CompareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AnalysisGate id={id} title={t.compare.title}>{(analysis) => <Compare {...analysis} />}</AnalysisGate>;
}

/** Os últimos três meses contra os três anteriores, ou metade contra metade em conversas curtas. */
function defaults(months: string[]): { a: Period; b: Period } {
  const size = Math.min(3, Math.floor(months.length / 2));
  const last = monthIndex(months[months.length - 1]);
  return {
    a: { from: monthFromIndex(last - size * 2 + 1), to: monthFromIndex(last - size) },
    b: { from: monthFromIndex(last - size + 1), to: monthFromIndex(last) },
  };
}

function Compare({ dataset }: LoadedAnalysis) {
  const months = listMonths(dataset);
  if (months.length < 2) return <Screen title={t.compare.title}><Message title={t.compare.shortTitle} body={t.compare.short} /></Screen>;
  return <Comparison dataset={dataset} months={months} />;
}

function Comparison({ dataset, months }: { dataset: LoadedAnalysis['dataset']; months: string[] }) {
  const colors = useColors();
  const [periods, setPeriods] = useState(() => defaults(months));
  const [picking, setPicking] = useState<'a' | 'b' | null>(null);
  const first = useMetrics(dataset, periods.a);
  const second = useMetrics(dataset, periods.b);
  const a = first.metrics;
  const b = second.metrics;
  const stale = first.stale || second.stale;

  const content = () => {
    if (first.error || second.error) return <Message title={t.common.genericError} body={t.common.computeError} />;
    if (!a || !b) return <Loading label={t.common.computing} hint={t.common.computingHint} />;
    const rowsA = personRows(dataset, a, colors);
    const rowsB = personRows(dataset, b, colors);
    const people = ranked(rowsB, (p) => p.messages + a.people[rowsB.findIndex((r) => r.metrics === p)].messages).slice(0, MAX_PEOPLE);
    const pairs = people.map((row) => ({ row, a: rowsA[rowsB.indexOf(row)].metrics, b: row.metrics }));
    const has = [a.total > 0, b.total > 0];
    const count = (label: string, x: number, y: number, format = formatInt) => (
      <Line key={label} label={label} a={format(x)} b={format(y)} change={signed(y - x, format)} />
    );
    const share = (label: string, pick: (p: typeof pairs[number]['a']) => number | null, any: [boolean, boolean]) => (
      <Section title={label}>
        {pairs.map((p) => {
          const x = has[0] && any[0] ? pick(p.a) : null;
          const y = has[1] && any[1] ? pick(p.b) : null;
          return (
            <Line
              key={p.row.look.id} label={p.row.name} color={p.row.color}
              a={x === null ? null : formatPercent(x)} b={y === null ? null : formatPercent(y)}
              change={x === null || y === null ? null : points(y - x)}
            />
          );
        })}
      </Section>
    );
    return (
      <View style={{ gap: 14, opacity: stale ? 0.45 : 1 }}>
        <Section title={t.compare.sections.volume}>
          {count(t.compare.total, a.total, b.total)}
          {count(t.compare.perDay, a.days ? a.total / a.days : 0, b.days ? b.total / b.days : 0, formatDecimal)}
          {count(t.compare.conversations, a.conversations, b.conversations)}
          {count(t.compare.activeDays, a.activeDays, b.activeDays)}
        </Section>
        {people.length > 1 ? (
          <>
            {dataset.participants.length > MAX_PEOPLE ? <AppText variant="small" tone="muted">{t.compare.groupLimit(MAX_PEOPLE)}</AppText> : null}
            {share(t.compare.sections.share, (p) => p.share, [true, true])}
            {share(t.compare.sections.starts, (p) => p.startShare, [a.people.some((p) => p.starts), b.people.some((p) => p.starts)])}
            <Section title={t.compare.sections.replies} badge={a.isGroup ? t.panel.approximate : undefined}>
              {pairs.map((p) => {
                const x = p.a.replyMedianMinutes;
                const y = p.b.replyMedianMinutes;
                return (
                  <Line
                    key={p.row.look.id} label={p.row.name} color={p.row.color}
                    a={x === null ? null : formatMinutes(x)} b={y === null ? null : formatMinutes(y)}
                    change={x === null || y === null ? null : signed(Math.round(y) - Math.round(x), formatMinutes)}
                  />
                );
              })}
            </Section>
            {share(t.compare.sections.questions, (p) => (p.turns ? p.questionShare : null), [true, true])}
          </>
        ) : null}
        {!a.isGroup && people.length === 2 ? (
          <Section title={t.compare.sections.interest}>
            {pairs.map((p) => {
              const x = p.a.interest?.status === 'ok' ? p.a.interest.score : null;
              const y = p.b.interest?.status === 'ok' ? p.b.interest.score : null;
              return (
                <Line
                  key={p.row.look.id} label={p.row.name} color={p.row.color} a={x === null ? null : String(x)} b={y === null ? null : String(y)}
                  change={x === null || y === null ? null : signed(y - x, formatInt)}
                />
              );
            })}
            {pairs.some((p) => p.a.interest?.status !== 'ok' || p.b.interest?.status !== 'ok') ? (
              <AppText variant="small" tone="muted">{t.compare.none} {t.interest.insufficientTitle}. {t.interest.minimum}</AppText>
            ) : null}
          </Section>
        ) : null}
      </View>
    );
  };

  return (
    <Screen title={t.compare.title}>
      <AppText tone="muted">{t.compare.intro}</AppText>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <PeriodButton name={t.compare.first} period={periods.a} onPress={() => setPicking('a')} />
        <PeriodButton name={t.compare.second} period={periods.b} onPress={() => setPicking('b')} />
      </View>
      {content()}
      {picking ? (
        <PeriodSheet
          title={picking === 'a' ? t.compare.first : t.compare.second} months={months} initial={periods[picking]} onClose={() => setPicking(null)}
          onApply={(p) => {
            setPeriods({ ...periods, [picking]: p });
            setPicking(null);
          }}
        />
      ) : null}
    </Screen>
  );
}

function signed(n: number, format: (n: number) => string): string {
  const text = format(Math.abs(n));
  if (n === 0 || text === '0') return t.compare.same;
  return `${n > 0 ? '+' : '−'}${text}`;
}

function points(n: number): string {
  const rounded = Math.round(n * 100);
  return rounded === 0 ? t.compare.same : t.compare.points(rounded);
}

function PeriodButton({ name, period, onPress }: { name: string; period: Period; onPress(): void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${t.compare.changeA11y(name)}: ${periodText(period)}`} onPress={onPress}
      style={({ pressed }) => ({ flex: 1, minHeight: 64, backgroundColor: colors.raised, borderRadius: 18, borderBottomLeftRadius: 5, padding: 12, opacity: pressed ? 0.65 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <AppText variant="small" tone="muted" style={{ flex: 1 }}>{name}</AppText>
        <Icon name="edit" size={16} color={colors.accentText} />
      </View>
      <AppText variant="strong">{t.period.range(formatMonth(period.from), formatMonth(period.to))}</AppText>
    </Pressable>
  );
}

function Section({ title, badge, children }: { title: string; badge?: string; children: ReactNode }) {
  return (
    <Panel style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'baseline' }}>
        <AppText variant="heading">{title}</AppText>
        {badge ? <AppText variant="tiny" tone="muted">{badge}</AppText> : null}
      </View>
      <View importantForAccessibility="no-hide-descendants" aria-hidden style={{ flexDirection: 'row', gap: 8, marginBottom: -8 }}>
        {t.compare.columns.map((column, i) => (
          <AppText key={column} variant="small" tone="accentText" style={{ flex: 1, fontWeight: '700', textAlign: i === 2 ? 'right' : 'left' }}>{column}</AppText>
        ))}
      </View>
      {children}
    </Panel>
  );
}

function Line({ label, a, b, change, color }: { label: string; a: string | null; b: string | null; change: string | null; color?: string }) {
  const say = (v: string | null) => v ?? t.compare.noneA11y;
  return (
    <View accessible accessibilityLabel={`${label}. ${t.compare.first}: ${say(a)}. ${t.compare.second}: ${say(b)}. ${t.compare.difference}: ${say(change)}`} style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {color ? <Dot color={color} /> : null}
        <AppText variant="small" tone="muted" style={{ flex: 1 }}>{label}</AppText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <AppText variant="heading" accessibilityRole="text" style={{ flex: 1 }}>{a ?? t.compare.none}</AppText>
        <AppText variant="heading" accessibilityRole="text" style={{ flex: 1 }}>{b ?? t.compare.none}</AppText>
        <AppText variant="small" tone="second" style={{ flex: 1, textAlign: 'right', fontWeight: '700' }}>{change ?? t.compare.none}</AppText>
      </View>
    </View>
  );
}
