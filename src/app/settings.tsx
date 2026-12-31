import { usePreventRemove, useRouter } from 'expo-router';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { ONLINE } from '@/ai/online';
import { clearShared } from '@/backup/files';
import { SILENCE_HOURS_MAX, SILENCE_HOURS_MIN, SIGNAL_KEYS, isValidCriteria } from '@/core/metrics';
import { BUILTIN_STOPWORDS } from '@/core/text';
import { DEFAULT_CRITERIA, type Criteria } from '@/core/types';
import { useStore } from '@/store/provider';
import type { ThemeMode } from '@/store/types';
import { t } from '@/strings';
import { formatMinutes } from '@/strings/format';
import { Button, Chip, Field, LinkRow, Panel, Radio, Stepper, ToggleRow } from '@/ui/controls';
import { Dialog } from '@/ui/dialog';
import { Screen, useGoBack } from '@/ui/screen';
import { BackupPanel, LanguagePanel, LockToggle, RulesPanel, TextPanel, WidgetPanel } from '@/ui/settings/more';
import { AppText } from '@/ui/text';

const DOUBLE_STEPS = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720, 900, 1080, 1260, 1380];
const WEIGHT_STEP = 5;

const same = (a: Criteria, b: Criteria) => JSON.stringify([a.silenceHours, a.doubleMinutes, SIGNAL_KEYS.map((k) => a.weights[k])])
  === JSON.stringify([b.silenceHours, b.doubleMinutes, SIGNAL_KEYS.map((k) => b.weights[k])]);

export default function Settings() {
  const router = useRouter();
  const goBack = useGoBack();
  const { settings, updateSettings, removeAll } = useStore();
  const [draft, setDraft] = useState<Criteria>(settings.criteria);
  const [dialog, setDialog] = useState<'leave' | 'restore' | 'wipe' | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = !same(draft, settings.criteria);
  const sum = SIGNAL_KEYS.reduce((total, k) => total + draft.weights[k], 0);
  const limit = draft.silenceHours * 60;
  const steps = DOUBLE_STEPS.filter((m) => m < limit);

  usePreventRemove(dirty && dialog !== 'leave' && dialog !== 'wipe', () => setDialog('leave'));

  const change = (next: Criteria) => {
    setSaved(false);
    setDraft(next);
  };
  const setSilence = (silenceHours: number) => {
    const max = DOUBLE_STEPS.filter((m) => m < silenceHours * 60).at(-1) ?? 15;
    change({ ...draft, silenceHours, doubleMinutes: Math.min(draft.doubleMinutes, max) });
  };
  const stepDouble = (direction: -1 | 1) => {
    const next = direction === 1 ? steps.find((m) => m > draft.doubleMinutes) : steps.filter((m) => m < draft.doubleMinutes).at(-1);
    if (next) change({ ...draft, doubleMinutes: next });
  };

  /** true se gravou */
  const persist = async (task: () => Promise<void>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await task();
      return true;
    } catch {
      setError(message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const quick = (patch: Parameters<typeof updateSettings>[0]) => {
    setError(null);
    updateSettings(patch).catch(() => setError(t.common.saveError));
  };

  const saveCriteria = async () => {
    if (await persist(() => updateSettings({ criteria: draft }), t.common.saveError)) setSaved(true);
  };
  const restore = async () => {
    const ok = await persist(() => updateSettings({ criteria: DEFAULT_CRITERIA, stopwords: { added: [], removed: [] } }), t.common.saveError);
    if (ok) setDraft(DEFAULT_CRITERIA);
    setDialog(null);
  };
  const wipe = async () => {
    clearShared();
    if (await persist(removeAll, t.common.storageError)) router.dismissTo('/');
    else setDialog(null);
  };

  return (
    <Screen
      title={t.settings.title}
      onBack={() => (dirty ? setDialog('leave') : goBack())}
      footer={dirty || error || saved ? (
        <>
          {error ? <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
          {saved && !dirty ? <AppText variant="small" tone="second" accessibilityLiveRegion="polite">{t.settings.saved}</AppText> : null}
          {dirty ? (
            <Button label={sum === 100 ? t.settings.saveCriteria : t.settings.remaining(100 - sum)} disabled={!isValidCriteria(draft)} busy={busy} onPress={saveCriteria} />
          ) : null}
        </>
      ) : undefined}
    >
      <Panel style={{ gap: 16 }}>
        <View>
          <AppText variant="heading">{t.settings.criteria}</AppText>
          <AppText variant="small" tone="muted">{t.settings.criteriaHint}</AppText>
        </View>
        <Setting label={t.settings.silence} hint={t.settings.silenceHint}>
          <Stepper
            value={t.settings.hours(draft.silenceHours)} what={t.settings.silence}
            canDecrease={draft.silenceHours > SILENCE_HOURS_MIN} canIncrease={draft.silenceHours < SILENCE_HOURS_MAX}
            onChange={(d) => setSilence(draft.silenceHours + d)}
          />
        </Setting>
        <Setting label={t.settings.double} hint={t.settings.doubleHint}>
          <Stepper
            value={formatMinutes(draft.doubleMinutes)} what={t.settings.double}
            canDecrease={draft.doubleMinutes > steps[0]} canIncrease={draft.doubleMinutes < steps[steps.length - 1]} onChange={stepDouble}
          />
        </Setting>
      </Panel>

      <Panel style={{ gap: 14 }}>
        <View>
          <AppText variant="heading">{t.settings.weights}</AppText>
          <AppText variant="small" tone={sum === 100 ? 'muted' : 'accentText'} accessibilityLiveRegion="polite">
            {sum === 100 ? t.settings.sumOk : `${t.settings.weightsHint} ${t.settings.remaining(100 - sum)}.`}
          </AppText>
        </View>
        {SIGNAL_KEYS.map((key) => (
          <Setting key={key} label={t.interest.signals[key]}>
            <Stepper
              value={`${draft.weights[key]}%`} what={t.settings.weightA11y(t.interest.signals[key])}
              canDecrease={draft.weights[key] > 0} canIncrease={draft.weights[key] < 100}
              onChange={(d) => change({ ...draft, weights: { ...draft.weights, [key]: Math.min(100, Math.max(0, draft.weights[key] + d * WEIGHT_STEP)) } })}
            />
          </Setting>
        ))}
      </Panel>

      <Words />

      <RulesPanel onChange={quick} />
      <TextPanel onChange={quick} />

      {ONLINE ? (
        <Panel style={{ gap: 4 }}>
          <LinkRow icon="spark" label={t.ai.settings} hint={t.ai.off} onPress={() => router.push('/ai-settings')} />
        </Panel>
      ) : null}

      <Panel>
        <AppText variant="heading">{t.settings.appearance}</AppText>
        <LockToggle onChange={quick} />
        <ToggleRow label={t.settings.hideNames} hint={t.settings.hideNamesHint} value={settings.hideNames} onChange={(hideNames) => quick({ hideNames })} />
        <View accessibilityRole="radiogroup" accessibilityLabel={t.settings.theme}>
          <AppText variant="strong">{t.settings.theme}</AppText>
          {(Object.keys(t.settings.themes) as ThemeMode[]).map((theme) => (
            <Radio key={theme} label={t.settings.themes[theme]} selected={settings.theme === theme} onPress={() => quick({ theme })} />
          ))}
        </View>
      </Panel>

      <LanguagePanel onChange={quick} />
      <WidgetPanel onChange={quick} />

      <Panel style={{ gap: 4 }}>
        <LinkRow icon="help" label={t.settings.about} onPress={() => router.push('/about')} />
      </Panel>

      <BackupPanel onRestored={setDraft} />

      <Panel>
        <AppText variant="heading">{t.settings.dataTitle}</AppText>
        <Button kind="secondary" label={t.settings.restore} onPress={() => setDialog('restore')} />
        <Button kind="danger" icon="trash" label={t.settings.wipe} onPress={() => setDialog('wipe')} />
      </Panel>

      {dialog === 'leave' ? (
        <Dialog title={t.settings.unsavedTitle} body={t.settings.unsavedBody} confirm={t.settings.leave} cancel={t.settings.stay} onConfirm={goBack} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === 'restore' ? (
        <Dialog title={t.settings.restoreTitle} body={t.settings.restoreBody} confirm={t.settings.restoreConfirm} onConfirm={restore} onClose={() => setDialog(null)} busy={busy} />
      ) : null}
      {dialog === 'wipe' ? (
        <Dialog danger title={t.settings.wipeTitle} body={t.settings.wipeBody} confirm={t.settings.wipeConfirm} onConfirm={wipe} onClose={() => setDialog(null)} busy={busy} />
      ) : null}
    </Screen>
  );
}

function Setting({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 110 * fontScale }}>
        <AppText variant="strong">{label}</AppText>
        {hint ? <AppText variant="small" tone="muted">{hint}</AppText> : null}
      </View>
      {children}
    </View>
  );
}

function Words() {
  const { settings: { stopwords }, updateSettings } = useStore();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const word = text.trim().normalize('NFC').toLowerCase().replace(/’/g, "'");
  const ignored = stopwords.added.includes(word) || (BUILTIN_STOPWORDS.has(word) && !stopwords.removed.includes(word));

  const store = (next: typeof stopwords) => updateSettings({ stopwords: next }).catch(() => setError(t.common.saveError));
  const without = (list: string[], w: string) => list.filter((item) => item !== w);

  const apply = (ignore: boolean) => {
    if (!word || /\s/.test(word)) return setError(t.settings.wordInvalid);
    if (ignore === ignored) return setError(ignore ? t.settings.wordAlready : t.settings.wordNotIgnored);
    const builtin = BUILTIN_STOPWORDS.has(word);
    setError(null);
    setText('');
    void store(ignore
      ? { added: builtin ? stopwords.added : [...stopwords.added, word], removed: without(stopwords.removed, word) }
      : { added: without(stopwords.added, word), removed: builtin ? [...stopwords.removed, word] : stopwords.removed });
  };

  const list = (title: string, items: string[], key: 'added' | 'removed') => (items.length ? (
    <View>
      <AppText variant="small" tone="muted">{title}</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, marginLeft: -4 }}>
        {items.map((w) => (
          <Chip key={w} icon="close" label={w} accessibilityLabel={t.settings.wordRemoveA11y(w)} selected={false} onPress={() => store({ ...stopwords, [key]: without(stopwords[key], w) })} />
        ))}
      </View>
    </View>
  ) : null);

  return (
    <Panel>
      <View>
        <AppText variant="heading">{t.settings.words}</AppText>
        <AppText variant="small" tone="muted">{t.settings.wordsHint}</AppText>
      </View>
      <Field
        label={t.settings.wordsInput} placeholder={t.settings.wordsPlaceholder} value={text} error={error} autoCapitalize="none" autoCorrect={false} maxLength={40}
        onChangeText={(value) => { setText(value); setError(null); }} onSubmitEditing={() => apply(true)} returnKeyType="done"
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button kind="secondary" label={t.settings.wordsIgnore} onPress={() => apply(true)} disabled={!word} style={{ flexGrow: 1 }} />
        <Button kind="secondary" label={t.settings.wordsCount} onPress={() => apply(false)} disabled={!word} style={{ flexGrow: 1 }} />
      </View>
      {list(t.settings.wordsAdded, stopwords.added, 'added')}
      {list(t.settings.wordsRemoved, stopwords.removed, 'removed')}
      {!stopwords.added.length && !stopwords.removed.length ? <AppText variant="small" tone="muted">{t.settings.wordsNone}</AppText> : null}
    </Panel>
  );
}
