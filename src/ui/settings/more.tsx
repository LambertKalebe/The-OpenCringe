import { useState } from 'react';
import { View } from 'react-native';

import { pickText, shareText } from '@/backup/files';
import { readBackup, writeBackup, type Backup, type BackupItem } from '@/backup/format';
import { GREEN_RULES, RED_RULES } from '@/core/signals';
import type { Criteria, TextRule } from '@/core/types';
import { useStore } from '@/store/provider';
import type { LanguageMode, Settings } from '@/store/types';
import { t } from '@/strings';

import { Button, Panel, Radio, ToggleRow } from '../controls';
import { Dialog } from '../dialog';
import { authenticate, canLock } from '../lock-gate';
import { AppText } from '../text';

type Quick = (patch: Partial<Settings>) => void;

export function LanguagePanel({ onChange }: { onChange: Quick }) {
  const { settings } = useStore();
  return (
    <Panel style={{ gap: 6 }}>
      <AppText variant="heading">{t.options.language}</AppText>
      {(['system', 'pt', 'en'] satisfies LanguageMode[]).map((language) => (
        <Radio key={language} label={t.options.languages[language]} selected={settings.language === language} onPress={() => onChange({ language })} />
      ))}
    </Panel>
  );
}

export function LockToggle({ onChange }: { onChange: Quick }) {
  const { settings: { lock } } = useStore();
  const [error, setError] = useState<string | null>(null);
  // Para ligar e para desligar: quem pegou o celular aberto não tira o bloqueio.
  const toggle = async (next: boolean) => {
    setError(null);
    try {
      if (!(await canLock())) {
        if (next) setError(t.lock.unavailable);
        else onChange({ lock: false });
      } else if (await authenticate()) onChange({ lock: next });
      else setError(t.lock.failed);
    } catch {
      setError(t.lock.failed);
    }
  };
  return (
    <View>
      <ToggleRow label={t.lock.setting} hint={t.lock.settingHint} value={lock} onChange={(v) => { void toggle(v); }} />
      {error ? <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
    </View>
  );
}

export function TextPanel({ onChange }: { onChange: Quick }) {
  const { settings: { keepExcerpts, keepSample } } = useStore();
  return (
    <Panel>
      <View>
        <AppText variant="heading">{t.options.text}</AppText>
        <AppText variant="small" tone="muted">{t.options.onImport}</AppText>
      </View>
      <ToggleRow label={t.options.keepExcerpts} hint={t.options.keepExcerptsHint} value={keepExcerpts} onChange={(v) => onChange({ keepExcerpts: v })} />
      <ToggleRow label={t.options.keepSample} hint={t.options.keepSampleHint} value={keepSample} onChange={(v) => onChange({ keepSample: v })} />
    </Panel>
  );
}

export function RulesPanel({ onChange }: { onChange: Quick }) {
  const { settings: { disabledRules } } = useStore();
  const [open, setOpen] = useState(false);
  const row = (rule: TextRule) => (
    <ToggleRow
      key={rule} label={t.signals.rules[rule].name} hint={t.signals.rules[rule].how} value={!disabledRules.includes(rule)}
      onChange={(on) => onChange({ disabledRules: on ? disabledRules.filter((r) => r !== rule) : [...disabledRules, rule] })}
    />
  );
  return (
    <Panel>
      <View>
        <AppText variant="heading">{t.options.rules}</AppText>
        <AppText variant="small" tone="muted">{t.options.rulesHint}</AppText>
      </View>
      {open ? (
        <>
          <AppText variant="small" tone="danger" style={{ fontWeight: '700' }}>{t.signals.red}</AppText>
          {RED_RULES.map(row)}
          <AppText variant="small" tone="second" style={{ fontWeight: '700' }}>{t.signals.green}</AppText>
          {GREEN_RULES.map(row)}
        </>
      ) : null}
      <Button kind="secondary" label={open ? t.common.seeLess : t.common.seeMore(RED_RULES.length + GREEN_RULES.length)} onPress={() => setOpen(!open)} />
    </Panel>
  );
}

export function WidgetPanel({ onChange }: { onChange: Quick }) {
  const { settings: { widgetAnalysis }, analyses } = useStore();
  const known = analyses.some((a) => a.id === widgetAnalysis);
  return (
    <Panel style={{ gap: 6 }}>
      <AppText variant="heading">{t.widget.setting}</AppText>
      <AppText variant="small" tone="muted">{t.widget.settingHint}</AppText>
      <Radio label={t.widget.latest} selected={!known} onPress={() => onChange({ widgetAnalysis: null })} />
      {analyses.slice(0, 20).map((a) => <Radio key={a.id} label={a.title} selected={a.id === widgetAnalysis} onPress={() => onChange({ widgetAnalysis: a.id })} />)}
    </Panel>
  );
}

export function BackupPanel({ onRestored }: { onRestored(criteria: Criteria): void }) {
  const { analyses, load, reports, save, saveReport, settings, updateSettings } = useStore();
  const [busy, setBusy] = useState<'create' | 'restore' | null>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [notice, setNotice] = useState<{ text: string; bad: boolean } | null>(null);

  const create = async () => {
    setBusy('create');
    setNotice(null);
    try {
      const items: BackupItem[] = [];
      for (const { id, title, createdAt, updatedAt } of analyses) {
        const found = await load(id);
        if (!found) continue;
        const list = await reports(id);
        items.push({ title, createdAt, updatedAt, dataset: found.dataset, reports: list.map(({ createdAt: at, task, question, model, text }) => ({ createdAt: at, task, question, model, text })) });
      }
      await shareText('opencringe-backup.json', writeBackup({ settings, items }), 'application/json');
      setNotice({ text: t.backup.created, bad: false });
    } catch {
      setNotice({ text: t.backup.failed, bad: true });
    }
    setBusy(null);
  };

  const choose = async () => {
    setNotice(null);
    try {
      const text = await pickText();
      if (text !== null) setPending(readBackup(text));
    } catch {
      setNotice({ text: t.backup.invalid, bad: true });
    }
  };

  const restore = async (backup: Backup) => {
    setBusy('restore');
    let done = 0;
    try {
      // Do mais antigo ao mais novo, para a lista ficar na mesma ordem.
      for (const item of [...backup.items].reverse()) {
        const id = await save(item.title, item.dataset, { createdAt: item.createdAt, updatedAt: item.updatedAt });
        done++;
        for (const report of item.reports) await saveReport({ ...report, analysisId: id });
      }
      // O bloqueio e o widget são deste aparelho.
      await updateSettings({ ...backup.settings, lock: settings.lock, widgetAnalysis: settings.widgetAnalysis });
      onRestored(backup.settings.criteria);
      setNotice({ text: t.backup.restored(done), bad: false });
    } catch {
      setNotice({ text: t.backup.partial(done), bad: true });
    }
    setPending(null);
    setBusy(null);
  };

  return (
    <Panel>
      <AppText variant="heading">{t.backup.title}</AppText>
      <AppText variant="small" tone="muted">{t.backup.hint} {t.backup.warning}</AppText>
      <Button kind="secondary" icon="share" label={t.backup.create} onPress={() => { void create(); }} busy={busy === 'create'} disabled={!analyses.length || busy !== null} />
      <Button kind="secondary" icon="file" label={t.backup.restore} onPress={() => { void choose(); }} disabled={busy !== null} />
      {notice ? <AppText variant="small" tone={notice.bad ? 'danger' : 'second'} accessibilityLiveRegion="polite">{notice.text}</AppText> : null}
      {pending ? (
        <Dialog
          title={t.backup.restoreTitle} body={t.backup.restoreBody(pending.items.length)} confirm={t.backup.restore}
          onConfirm={() => { void restore(pending); }} onClose={() => setPending(null)} busy={busy === 'restore'}
        />
      ) : null}
    </Panel>
  );
}
