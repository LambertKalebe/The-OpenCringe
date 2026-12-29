import type { ComponentRef, ReactNode, Ref } from 'react';
import { Text, View, type TextStyle } from 'react-native';

import type { Metrics } from '@/core/types';
import { t } from '@/strings';
import { formatDecimal, formatInt, formatPercent } from '@/strings/format';

import { Mascot, Zigzag } from './mascot';
import { dark } from './theme';

export const SHARE_CARDS = ['summary', 'interest', 'starts', 'words'] as const;
export type ShareCardKind = typeof SHARE_CARDS[number];

export interface SharePerson { id: number; name: string; color: string; metrics: Metrics['people'][number] }

interface Props {
  kind: ShareCardKind;
  metrics: Metrics;
  /** já em ordem e com o nome que deve aparecer */
  people: SharePerson[];
  /** null quando os nomes estão ocultos */
  title: string | null;
  period: string;
  custom: boolean;
  /** largura em dp; tudo é proporcional a 360 */
  width: number;
  ref?: Ref<ComponentRef<typeof View>>;
}

const MAX_GROUP = 5;

/** Sempre no tema escuro e sem seguir a fonte do sistema: a imagem tem tamanho fixo. */
export function ShareCard({ kind, metrics, people, title, period, custom, width, ref }: Props) {
  const u = width / 360;
  const T = { u };
  const heading = { summary: t.share.summaryTitle, interest: t.share.interestTitle, starts: t.share.startsTitle, words: t.share.wordsTitle }[kind];
  return (
    <View ref={ref} collapsable={false} style={{ width, height: (width * 16) / 9, backgroundColor: dark.background, padding: 26 * u, paddingTop: 34 * u, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', right: -70 * u, top: -58 * u, width: 230 * u, height: 210 * u, borderRadius: 105 * u, backgroundColor: dark.surface }} />
      <View style={{ position: 'absolute', right: 24 * u, top: 30 * u }}><Mascot size={74 * u} /></View>
      <View style={{ minHeight: 84 * u, paddingRight: 96 * u, justifyContent: 'center' }}>
        {title ? <Txt {...T} size={14} color={dark.accentText} bold lines={1}>{title}</Txt> : null}
        <Txt {...T} size={27} bold lines={3} style={{ lineHeight: 30 * u, letterSpacing: -0.7 * u }}>{heading}</Txt>
      </View>
      <Txt {...T} size={13} color={dark.muted} style={{ marginTop: 6 * u }}>{period}</Txt>
      <View style={{ marginTop: 14 * u }}><Zigzag width={308 * u} height={10 * u} step={11 * u} stroke={2.6 * u} color={dark.accent} /></View>
      <View style={{ flex: 1, justifyContent: 'center', gap: (kind === 'words' && people.length > 2 ? 10 : 22) * u }}>
        {kind === 'summary' ? <Summary u={u} metrics={metrics} people={people} /> : null}
        {kind === 'interest' ? <InterestBody u={u} people={people} /> : null}
        {kind === 'starts' ? <Shares u={u} people={people} pick={(p) => p.metrics.startShare} count={(p) => `${formatInt(p.metrics.starts)} ${t.share.conversations}`} /> : null}
        {kind === 'words' ? <Words u={u} people={people} /> : null}
      </View>
      {kind === 'interest' ? <Txt {...T} size={12} color={dark.muted} style={{ marginBottom: 10 * u }}>{t.share.behaviour}</Txt> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 * u }}>
        <Txt {...T} size={11} color={dark.muted} style={{ flexShrink: 1 }}>{t.share.footer}</Txt>
        {custom ? (
          <View style={{ backgroundColor: dark.raised, borderRadius: 8 * u, paddingHorizontal: 8 * u, paddingVertical: 4 * u }}>
            <Txt {...T} size={11} bold>{t.share.customCriteria}</Txt>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Txt({ u, size, color = dark.text, bold, lines, style, children }: {
  u: number; size: number; color?: string; bold?: boolean; lines?: number; style?: TextStyle; children: ReactNode;
}) {
  return (
    <Text allowFontScaling={false} numberOfLines={lines} style={[{ fontSize: size * u, lineHeight: size * 1.25 * u, color, fontWeight: bold ? '800' : '400' }, style]}>
      {children}
    </Text>
  );
}

function Name({ u, person, right, size = 14 }: { u: number; person: SharePerson; right?: boolean; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * u, justifyContent: right ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: 11 * u, height: 11 * u, borderRadius: 6 * u, borderBottomLeftRadius: u, backgroundColor: person.color }} />
      <Txt u={u} size={size} bold lines={1} style={{ flexShrink: 1 }}>{person.name}</Txt>
    </View>
  );
}

function Track({ u, value, color, height = 12 }: { u: number; value: number; color: string; height?: number }) {
  return (
    <View style={{ height: height * u, borderRadius: 4 * u, backgroundColor: dark.raised }}>
      <View style={{ height: height * u, borderRadius: 4 * u, width: `${Math.min(100, value * 100)}%`, backgroundColor: color }} />
    </View>
  );
}

function Shares({ u, people, pick, count, limit = MAX_GROUP }: { u: number; people: SharePerson[]; limit?: number; pick(p: SharePerson): number; count(p: SharePerson): string }) {
  if (people.length === 2) {
    return (
      <View style={{ gap: 12 * u }}>
        <View style={{ flexDirection: 'row', gap: 14 * u }}>
          {people.map((p, i) => (
            <View key={p.id} style={{ flex: 1, alignItems: i ? 'flex-end' : 'flex-start' }}>
              <Txt u={u} size={54} bold style={{ letterSpacing: -2.5 * u }}>{formatPercent(pick(p))}</Txt>
              <Name u={u} person={p} right={i === 1} />
              <Txt u={u} size={12} color={dark.muted}>{count(p)}</Txt>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 3 * u, height: 20 * u }}>
          {people.filter((p) => pick(p) > 0).map((p) => (
            <View key={p.id} style={{ flexGrow: pick(p), flexBasis: 0, minWidth: 4 * u, borderRadius: 5 * u, backgroundColor: p.color }} />
          ))}
        </View>
      </View>
    );
  }
  const shown = [...people].sort((a, b) => pick(b) - pick(a)).slice(0, limit);
  const max = pick(shown[0]) || 1;
  return (
    <View style={{ gap: 12 * u }}>
      {shown.map((p) => (
        <View key={p.id} style={{ gap: 4 * u }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * u }}>
            <View style={{ flex: 1 }}><Name u={u} person={p} size={15} /></View>
            <Txt u={u} size={20} bold>{formatPercent(pick(p))}</Txt>
          </View>
          <Track u={u} value={pick(p) / max} color={p.color} />
        </View>
      ))}
    </View>
  );
}

function Summary({ u, metrics, people }: { u: number; metrics: Metrics; people: SharePerson[] }) {
  const stats = [
    [formatInt(metrics.conversations), t.share.conversations],
    [formatDecimal(metrics.days ? metrics.total / metrics.days : 0), t.share.perDay],
    [formatInt(metrics.streak?.days ?? 0), t.share.streak],
  ];
  return (
    <>
      <View>
        <Txt u={u} size={metrics.total >= 100_000 ? 62 : 76} bold lines={1} style={{ letterSpacing: -4 * u, lineHeight: 80 * u }}>{formatInt(metrics.total)}</Txt>
        <Txt u={u} size={18} bold>{t.cards.total.unit(metrics.total)}</Txt>
      </View>
      {people.length > 1 ? <Shares u={u} people={people} limit={3} pick={(p) => p.metrics.share} count={(p) => t.common.messages(p.metrics.messages)} /> : null}
      <View style={{ flexDirection: 'row', gap: 10 * u }}>
        {stats.map(([value, label]) => (
          <View key={label} style={{ flex: 1 }}>
            <Txt u={u} size={24} bold lines={1}>{value}</Txt>
            <Txt u={u} size={12} color={dark.muted}>{label}</Txt>
          </View>
        ))}
      </View>
    </>
  );
}

function InterestBody({ u, people }: { u: number; people: SharePerson[] }) {
  return people.map((p) => {
    const { interest } = p.metrics;
    if (interest?.status !== 'ok') return null;
    return (
      <View key={p.id} style={{ gap: 8 * u, backgroundColor: dark.surface, borderRadius: 20 * u, borderBottomLeftRadius: 5 * u, padding: 16 * u }}>
        <Name u={u} person={p} size={15} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 * u }}>
          <Txt u={u} size={60} bold style={{ letterSpacing: -3 * u, lineHeight: 62 * u }}>{interest.score}</Txt>
          <View style={{ paddingBottom: 7 * u }}>
            <Txt u={u} size={18} bold>{t.interest.bands[interest.band]}</Txt>
            <Txt u={u} size={12} color={dark.muted}>{t.interest.outOf}</Txt>
          </View>
        </View>
        <Track u={u} value={interest.score / 100} color={p.color} height={10} />
      </View>
    );
  });
}

function Words({ u, people }: { u: number; people: SharePerson[] }) {
  return people.slice(0, 3).map((p) => (
    <View key={p.id} style={{ gap: (people.length > 2 ? 4 : 7) * u, backgroundColor: dark.surface, borderRadius: 20 * u, borderBottomLeftRadius: 5 * u, padding: (people.length > 2 ? 12 : 15) * u }}>
      <Name u={u} person={p} />
      {p.metrics.topWords.length ? (
        <Txt u={u} size={people.length > 2 ? 16 : 21} bold lines={people.length > 2 ? 2 : 3}>{p.metrics.topWords.slice(0, 5).map((w) => w.term).join('  ·  ')}</Txt>
      ) : <Txt u={u} size={13} color={dark.muted}>{t.compare.none}</Txt>}
      {p.metrics.topEmojis.length ? (
        <Txt u={u} size={people.length > 2 ? 20 : 28} lines={1}>{p.metrics.topEmojis.slice(0, 5).map((e) => e.term).join(' ')}</Txt>
      ) : null}
    </View>
  ));
}
