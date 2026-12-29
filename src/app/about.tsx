import Constants from 'expo-constants';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { useStore } from '@/store/provider';
import { t } from '@/strings';
import { LinkRow, Panel } from '@/ui/controls';
import { Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';

const CODE_URL = 'https://github.com/LambertKalebe/The-OpenCringe';

export default function About() {
  const { settings: { criteria } } = useStore();
  const [failed, setFailed] = useState(false);
  return (
    <Screen title={t.about.title}>
      <Panel style={{ gap: 14 }}>
        <AppText variant="heading">{t.about.rulesTitle}</AppText>
        {t.about.rules(criteria).map((rule) => (
          <View key={rule.title} style={{ gap: 2 }}>
            <AppText variant="strong">{rule.title}</AppText>
            <AppText variant="small" tone="muted">{rule.body}</AppText>
          </View>
        ))}
      </Panel>
      <Panel>
        <AppText variant="heading">{t.about.indexTitle}</AppText>
        <AppText variant="small" tone="muted">{t.about.indexIntro}</AppText>
        {t.interest.rules.map((rule) => <AppText key={rule} variant="small">{rule}</AppText>)}
        <AppText variant="small" style={{ fontWeight: '700' }}>{t.about.indexWeights(criteria.weights)}</AppText>
        <AppText variant="small" tone="muted">{t.interest.minimum}</AppText>
      </Panel>
      {[[t.about.limitsTitle, t.about.limits], [t.about.privacyTitle, t.about.privacy]].map(([title, body]) => (
        <Panel key={title} style={{ gap: 6 }}>
          <AppText variant="heading">{title}</AppText>
          <AppText variant="small" tone="muted">{body}</AppText>
        </Panel>
      ))}
      <Panel style={{ gap: 6 }}>
        <AppText variant="heading">{t.appName}</AppText>
        <AppText variant="small">{t.about.version(Constants.expoConfig?.version ?? '?')}</AppText>
        <AppText variant="small" tone="muted">{t.about.license}</AppText>
        <AppText variant="small" tone="muted">{t.about.affiliation}</AppText>
        <LinkRow
          role="link" icon="external" label={t.about.code} hint={t.about.codeHint}
          onPress={() => { setFailed(false); Linking.openURL(CODE_URL).catch(() => setFailed(true)); }}
        />
        {failed ? <AppText variant="small" tone="danger" selectable>{t.about.linkError} {CODE_URL}</AppText> : null}
      </Panel>
    </Screen>
  );
}
