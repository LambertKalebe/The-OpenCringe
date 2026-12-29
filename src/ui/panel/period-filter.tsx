import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { Period } from '@/core/types';
import { t } from '@/strings';
import { formatMonth, formatMonthLong } from '@/strings/format';

import { Button, Chip } from '../controls';
import { Sheet } from '../dialog';
import { AppText } from '../text';
import { MAX_WIDTH } from '../theme';
import { lastMonths, samePeriod } from './helpers';

export function PeriodFilter({ months, value, onChange }: { months: string[]; value: Period | null; onChange(period: Period | null): void }) {
  const [picking, setPicking] = useState(false);
  const presets = [
    { label: t.period.last3, a11y: t.period.last3A11y, count: 3 },
    { label: t.period.last12, a11y: t.period.last12A11y, count: 12 },
  ].filter((p) => months.length > p.count).map((p) => ({ ...p, period: lastMonths(months, p.count) }));
  const isPreset = presets.some((p) => samePeriod(p.period, value));
  const custom = value !== null && !isPreset;
  if (months.length < 2) return null;
  return (
    <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={t.period.label} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>
        <Chip label={t.period.all} selected={value === null} onPress={() => onChange(null)} />
        {presets.map((p) => (
          <Chip key={p.count} label={p.label} accessibilityLabel={p.a11y} selected={samePeriod(p.period, value)} onPress={() => onChange(p.period)} />
        ))}
        <Chip
          icon="calendar"
          label={custom ? t.period.range(formatMonth(value.from), formatMonth(value.to)) : t.period.custom}
          selected={custom}
          onPress={() => setPicking(true)}
        />
      </ScrollView>
      {picking ? (
        <PeriodSheet
          months={months}
          initial={value ?? { from: months[0], to: months[months.length - 1] }}
          onClose={() => setPicking(false)}
          onApply={(p) => {
            setPicking(false);
            onChange(p.from === months[0] && p.to === months[months.length - 1] ? null : p);
          }}
        />
      ) : null}
    </View>
  );
}

export function PeriodSheet({ months, initial, onApply, onClose, title = t.period.pickTitle }: {
  months: string[]; initial: Period; onApply(period: Period): void; onClose(): void; title?: string;
}) {
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const pickFrom = (month: string) => {
    setFrom(month);
    if (month > to) setTo(month);
  };
  const pickTo = (month: string) => {
    setTo(month);
    if (month < from) setFrom(month);
  };
  return (
    <Sheet title={title} body={t.period.pickHint} onClose={onClose}>
      <View style={{ gap: 8 }}>
        <MonthRow label={t.period.from} months={months} value={from} onPick={pickFrom} />
        <MonthRow label={t.period.to} months={months} value={to} onPick={pickTo} />
        <Button label={`${t.period.apply}: ${t.period.range(formatMonth(from), formatMonth(to))}`} onPress={() => onApply({ from, to })} style={{ marginTop: 8 }} />
      </View>
    </Sheet>
  );
}

const CHIP_GUESS = 86;

/** Um ano por linha caberia menos meses na tela; a fila rolável começa no mês escolhido. */
function MonthRow({ label, months, value, onPick }: { label: string; months: string[]; value: string; onPick(month: string): void }) {
  const [start] = useState(() => Math.max(0, months.indexOf(value) - 1) * CHIP_GUESS);
  return (
    <View accessibilityLabel={label}>
      <AppText variant="small" tone="muted">{label}: <AppText variant="small" style={{ fontWeight: '700' }}>{formatMonthLong(value)}</AppText></AppText>
      <ScrollView horizontal contentOffset={{ x: start, y: 0 }} showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 4, paddingHorizontal: 20 }}>
        {months.map((month) => (
          <Chip key={month} label={formatMonth(month)} accessibilityLabel={`${label} ${formatMonthLong(month)}`} selected={month === value} onPress={() => onPick(month)} />
        ))}
      </ScrollView>
    </View>
  );
}
