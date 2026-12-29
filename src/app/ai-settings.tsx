import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { listModels } from '@/ai/client';
import { loadKey, saveKey } from '@/ai/key';
import { AiError, cleanBaseUrl, PROVIDERS, providerOf, type AiErrorCode, type ProviderId } from '@/core/ai/providers';
import type { AiTone } from '@/core/ai/prompt';
import { useStore } from '@/store/provider';
import { t } from '@/strings';
import { Button, Chip, Field, LinkRow, Panel, Radio } from '@/ui/controls';
import { Sheet } from '@/ui/dialog';
import { Screen, useGoBack } from '@/ui/screen';
import { AppText } from '@/ui/text';

const NOTICE: Record<ProviderId, 'geminiNotice' | 'paidNotice' | 'customNotice'> = {
  gemini: 'geminiNotice', claude: 'paidNotice', openai: 'paidNotice', openrouter: 'paidNotice', custom: 'customNotice',
};

export default function AiSettingsScreen() {
  const goBack = useGoBack();
  const { settings: { ai }, updateSettings } = useStore();
  const [provider, setProvider] = useState<ProviderId>(ai.provider);
  const [models, setModels] = useState(ai.models);
  const [baseUrl, setBaseUrl] = useState(ai.baseUrl);
  const [key, setKey] = useState('');
  const [saved, setSaved] = useState<{ provider: ProviderId; key: string } | null>(null);
  const [list, setList] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<'models' | 'save' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const info = providerOf(provider);
  const model = models[provider] ?? info.defaultModel;
  const savedKey = saved?.provider === provider ? saved.key : '';
  const current = key.trim() || savedKey;
  const urlBad = provider === 'custom' && baseUrl.trim() !== '' && !cleanBaseUrl(baseUrl);
  const ready = model.trim() !== '' && (provider === 'custom' ? cleanBaseUrl(baseUrl) !== null : current !== '');

  useEffect(() => {
    let alive = true;
    loadKey(provider).then((found) => { if (alive) setSaved({ provider, key: found }); });
    return () => { alive = false; };
  }, [provider]);

  useEffect(() => () => request.current?.abort(), []);

  const fail = (code: AiErrorCode) => setError(t.ai.errors[code]);
  const setModel = (value: string) => setModels({ ...models, [provider]: value });

  const fetchModels = async () => {
    setBusy('models');
    setError(null);
    const abort = new AbortController();
    request.current = abort;
    try {
      const found = await listModels({ provider, model: '', baseUrl, key: current }, abort.signal);
      if (found.length) setList(found);
      else setError(t.ai.modelsNone);
    } catch (e) {
      if (!abort.signal.aborted) fail(e instanceof AiError ? e.code : 'server');
    }
    setBusy(null);
  };

  const save = async () => {
    setBusy('save');
    setError(null);
    try {
      if (key.trim()) await saveKey(provider, key.trim());
      await updateSettings({ ai: { ...ai, provider, baseUrl: baseUrl.trim(), models: { ...models, [provider]: model.trim() } } });
      goBack();
    } catch {
      setError(t.common.saveError);
      setBusy(null);
    }
  };

  const removeKey = async () => {
    try {
      await saveKey(provider, '');
      setSaved({ provider, key: '' });
      setKey('');
    } catch {
      setError(t.common.saveError);
    }
  };

  return (
    <Screen
      title={t.ai.settingsTitle}
      footer={(
        <>
          {error ? <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
          <Button label={t.ai.save} onPress={save} disabled={!ready || busy === 'models'} busy={busy === 'save'} />
        </>
      )}
    >
      <Panel style={{ gap: 6 }}>
        <AppText variant="heading">{t.ai.provider}</AppText>
        {PROVIDERS.map((p) => (
          <Radio key={p.id} label={p.name || t.ai.customProvider} selected={p.id === provider} onPress={() => { setProvider(p.id); setKey(''); setError(null); }} />
        ))}
        <View style={{ height: 4 }} />
        <AppText variant="small" tone="accentText">{t.ai[NOTICE[provider]]}</AppText>
      </Panel>

      <Panel>
        {provider === 'custom' ? (
          <Field
            label={t.ai.baseUrl} value={baseUrl} onChangeText={setBaseUrl} placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url"
            error={urlBad ? t.ai.baseUrlInvalid : null}
          />
        ) : null}
        <Field label={t.ai.key} value={key} onChangeText={setKey} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" importantForAutofill="no" />
        <AppText variant="small" tone="muted">{savedKey ? `${t.ai.keySaved} ` : ''}{t.ai.keyHint}</AppText>
        {info.keyUrl ? <LinkRow role="link" icon="external" label={t.ai.keyGet} hint={info.name} onPress={() => { Linking.openURL(info.keyUrl).catch(() => setError(`${t.about.linkError} ${info.keyUrl}`)); }} /> : null}
        {savedKey ? <Button kind="plain" icon="trash" label={t.ai.keyRemove} onPress={() => { void removeKey(); }} /> : null}
      </Panel>

      <Panel>
        <Field label={t.ai.model} value={model} onChangeText={setModel} autoCapitalize="none" autoCorrect={false} />
        <AppText variant="small" tone="muted">{t.ai.modelHint}</AppText>
        <Button
          kind="secondary" icon="search" label={t.ai.modelsLoad} onPress={() => { void fetchModels(); }} busy={busy === 'models'}
          disabled={provider === 'custom' ? !cleanBaseUrl(baseUrl) : !current}
        />
      </Panel>

      <Panel style={{ gap: 4 }}>
        <AppText variant="heading">{t.ai.tone}</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 6 }}>
          {(Object.keys(t.ai.tones) as AiTone[]).map((tone) => (
            <Chip key={tone} label={t.ai.tones[tone]} selected={ai.tone === tone} onPress={() => { updateSettings({ ai: { ...ai, tone } }).catch(() => setError(t.common.saveError)); }} />
          ))}
        </View>
      </Panel>

      {list ? (
        <Sheet title={t.ai.model} onClose={() => setList(null)}>
          <ScrollView style={{ flexGrow: 0, flexShrink: 1 }}>
            {list.map((id) => (
              <Pressable key={id} accessibilityRole="button" onPress={() => { setModel(id); setList(null); }} style={{ minHeight: 48, justifyContent: 'center' }}>
                <AppText variant={id === model ? 'strong' : 'body'}>{id}</AppText>
              </Pressable>
            ))}
          </ScrollView>
        </Sheet>
      ) : null}
    </Screen>
  );
}
