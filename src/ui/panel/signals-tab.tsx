import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { BehaviourFlag, TextFlag } from '@/core/insights';
import { SERIOUS_RULES } from '@/core/signals';
import type { TextRule } from '@/core/types';
import { t } from '@/strings';
import { formatDate, formatInt } from '@/strings/format';

import { Card } from '../card';
import { Bars } from '../charts/bars';
import { SplitTrack } from '../charts/split';
import { Button, Dot, Panel } from '../controls';
import { Icon } from '../icons';
import { AppText } from '../text';
import { useColors } from '../theme';
import type { PersonRow } from './helpers';
import type { TabProps } from './summary-tab';

const isSerious = (rule: TextRule) => (SERIOUS_RULES as readonly TextRule[]).includes(rule);

export function SignalsTab({ metrics, insights, rows }: TabProps) {
  const colors = useColors();
  const router = useRouter();
  const { hasText, textFlags, behaviour } = insights;
  const red = textFlags.filter((f) => f.kind === 'red');
  const green = textFlags.filter((f) => f.kind === 'green');
  const sum = (flags: TextFlag[]) => flags.reduce((total, f) => total + f.total, 0);
  const [greens, reds] = [sum(green), sum(red)];

  return (
    <>
      <AppText variant="small" tone="muted">{t.signals.intro}</AppText>
      {!hasText ? (
        <Panel tone="raised">
          <AppText>{t.signals.noText}</AppText>
          <Button kind="secondary" icon="help" label={t.signals.reimport} onPress={() => router.push('/guide')} />
        </Panel>
      ) : greens + reds > 0 ? (
        <Card title={`${t.signals.green} × ${t.signals.red}`} result={t.signals.balance(greens, reds)} how={t.signals.balanceHow}>
          <SplitTrack height={20} parts={[{ key: 'green', share: greens, color: colors.second }, { key: 'red', share: reds, color: colors.danger }]} />
        </Card>
      ) : null}

      {red.some((f) => isSerious(f.rule)) ? (
        <Panel tone="raised" style={{ gap: 6 }}>
          <AppText variant="heading">{t.signals.helpTitle}</AppText>
          <AppText variant="small">{t.signals.help}</AppText>
        </Panel>
      ) : null}

      <Card
        title={t.signals.numbersTitle} how={t.signals.numbersHow}
        result={behaviour.length ? null : metrics.isGroup || rows.some((r) => r.metrics.interest?.status !== 'ok') ? t.signals.numbersGroup : t.signals.numbersNone}
      >
        {behaviour.map((flag) => <BehaviourLine key={`${flag.key}-${flag.person}`} flag={flag} rows={rows} />)}
      </Card>

      {hasText ? (
        <>
          <Heading label={t.signals.red} color={colors.danger} />
          {red.length ? red.map((f) => <FlagCard key={f.rule} flag={f} rows={rows} />) : <AppText tone="muted">{t.signals.noneRed}</AppText>}
          <Heading label={t.signals.green} color={colors.second} />
          {green.length ? green.map((f) => <FlagCard key={f.rule} flag={f} rows={rows} />) : <AppText tone="muted">{t.signals.noneGreen}</AppText>}
        </>
      ) : null}
    </>
  );
}

function Heading({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
      <Icon name="flag" color={color} />
      <AppText variant="title">{label}</AppText>
    </View>
  );
}

function BehaviourLine({ flag, rows }: { flag: BehaviourFlag; rows: PersonRow[] }) {
  const colors = useColors();
  const text = t.signals.behaviour[flag.key](flag.person === null ? '' : rows[flag.person].name, flag.value, flag.other ?? 0);
  return (
    <View accessible accessibilityLabel={`${flag.kind === 'red' ? t.signals.red : t.signals.green}: ${text}`} style={{ flexDirection: 'row', gap: 10 }}>
      <Icon name="flag" size={20} color={flag.kind === 'red' ? colors.danger : colors.second} />
      <AppText style={{ flex: 1 }}>{text}</AppText>
    </View>
  );
}

function FlagCard({ flag, rows }: { flag: TextFlag; rows: PersonRow[] }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const { name, how } = t.signals.rules[flag.rule];
  const people = rows.map((row, i) => ({ row, count: flag.counts[i] })).filter((p) => p.count > 0).sort((a, b) => b.count - a.count);
  return (
    <Card title={name} result={`${t.signals.times(flag.total)}, ${t.signals.rate(flag.rate)}.`} how={`${how} ${t.signals.excerptsLimit}`}>
      <Bars label={name} items={people.map(({ row, count }) => ({ key: row.look.id, name: row.name, color: row.color, value: count, label: formatInt(count) }))} />
      {flag.excerpts.length ? (
        <View style={{ gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 48, justifyContent: 'center' }}>
            <AppText variant="small" tone="accentText" style={{ fontWeight: '700' }}>{open ? t.signals.hideExcerpts : `${t.signals.excerpts} (${flag.excerpts.length})`}</AppText>
          </Pressable>
          {open ? flag.excerpts.map((e, i) => (
            <View key={i} accessible style={{ backgroundColor: colors.raised, borderRadius: 16, borderBottomLeftRadius: 4, padding: 12, gap: 4 }}>
              <AppText>{e.text}</AppText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Dot color={rows[e.a].color} />
                <AppText variant="tiny" tone="muted" style={{ flex: 1 }}>{rows[e.a].name} · {formatDate(e.ts)}</AppText>
              </View>
            </View>
          )) : null}
        </View>
      ) : <AppText variant="small" tone="muted">{t.signals.noExcerpts}</AppText>}
    </Card>
  );
}
