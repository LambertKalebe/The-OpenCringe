import { View } from 'react-native';

import { AppText } from './text';

const plain = (s: string) => s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1$2').replace(/`([^`]+)`/g, '$1');

function Inline({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (part ? <AppText key={i} style={i % 2 ? { fontWeight: '700' } : undefined}>{plain(part)}</AppText> : null));
}

/** O pouco de Markdown que a IA é instruída a usar: títulos, listas e negrito. */
export function RichText({ text }: { text: string }) {
  return (
    <View style={{ gap: 10 }}>
      {text.split(/\n+/).map((raw, i) => {
        const line = raw.trim();
        if (!line || /^[-*_]{3,}$/.test(line)) return null;
        const heading = /^#{1,6}\s+(.*)$/.exec(line);
        if (heading) return <AppText key={i} variant="heading" style={{ marginTop: 6 }}>{plain(heading[1].replace(/\*\*/g, ''))}</AppText>;
        const item = /^(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(line);
        if (item) {
          return (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <AppText tone="accentText" accessible={false}>{item[1] ? `${item[1]}.` : '•'}</AppText>
              <AppText selectable style={{ flex: 1 }}><Inline text={item[2]} /></AppText>
            </View>
          );
        }
        return <AppText key={i} selectable><Inline text={line} /></AppText>;
      })}
    </View>
  );
}
