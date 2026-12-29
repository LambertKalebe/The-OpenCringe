'use no memo';

// A biblioteca chama estes componentes como funções comuns: o React Compiler os quebraria.
import type { ReactNode } from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

import { t } from '@/strings';
import { formatInt } from '@/strings/format';

import type { WidgetData } from './data';

// Sem useColors: o widget é desenhado fora do app, sempre nas cores da marca.
const BACK = '#17122B';
const TEXT = '#FFF4EA';
const MUTED = '#BDB3D6';
const ACCENT = '#FF9566';

function Frame({ children }: { children: ReactNode }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ width: 'match_parent', height: 'match_parent', backgroundColor: BACK, borderRadius: 24, padding: 16, justifyContent: 'center', flexDirection: 'column' }}
    >
      {children}
    </FlexWidget>
  );
}

const Note = ({ text }: { text: string }) => <TextWidget text={text} maxLines={3} style={{ fontSize: 14, color: MUTED }} />;
const Name = ({ text }: { text: string }) => <TextWidget text={text} maxLines={1} truncate="END" style={{ fontSize: 13, fontWeight: 'bold', color: ACCENT }} />;

export function TotalWidget({ data }: { data: WidgetData }) {
  if (data.state !== 'ready') return <Frame><Name text={t.appName} /><Note text={data.state === 'locked' ? t.widget.locked : t.widget.empty} /></Frame>;
  return (
    <Frame>
      <Name text={data.title ?? t.appName} />
      <TextWidget text={formatInt(data.total)} maxLines={1} style={{ fontSize: 40, fontWeight: 'bold', color: TEXT }} />
      <TextWidget text={`${t.widget.messages} ${t.widget.days(data.days)} · ${t.widget.streak(data.streak)}`} maxLines={2} style={{ fontSize: 13, color: MUTED }} />
    </Frame>
  );
}

export function StreakWidget({ data }: { data: WidgetData }) {
  if (data.state !== 'ready') return <Frame><Name text={t.appName} /><Note text={data.state === 'locked' ? t.widget.locked : t.widget.empty} /></Frame>;
  return (
    <Frame>
      <Name text={data.title ?? t.appName} />
      <TextWidget text={formatInt(data.streak)} maxLines={1} style={{ fontSize: 44, fontWeight: 'bold', color: TEXT }} />
      <TextWidget text={t.widget.streak(data.streak).replace(/^\S+\s/, '')} maxLines={2} style={{ fontSize: 13, color: MUTED }} />
    </Frame>
  );
}
