import { Redirect, usePreventRemove, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { buildDataset } from '@/core/dataset';
import { DEFAULT_SAMPLE } from '@/core/signals/sample';
import { useImport, type ReadResult } from '@/store/import-flow';
import { useStore } from '@/store/provider';
import { t } from '@/strings';
import { formatDate, joinNames } from '@/strings/format';
import { Button, Chip, Field, Panel, Radio, ToggleRow } from '@/ui/controls';
import { Dialog, Sheet } from '@/ui/dialog';
import { Loading, Screen, useGoBack } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

export default function Review() {
  const { state, session } = useImport();
  if (state.phase !== 'ready') return <Redirect href={state.phase === 'idle' ? '/' : '/import'} />;
  return <ReviewForm key={session} result={state.result} rereading={state.rereading} rereadFailed={state.rereadFailed} />;
}

interface Person { name: string; messages: number; includes: string[] }

function ReviewForm({ result, rereading, rereadFailed }: { result: ReadResult; rereading: boolean; rereadFailed: boolean }) {
  const router = useRouter();
  const goBack = useGoBack();
  const { analyses, save, replace, settings } = useStore();
  const { changeDateOrder, finish } = useImport();
  const [title, setTitle] = useState(result.suggestedTitle);
  const [me, setMe] = useState<string | null>(null);
  const [merge, setMerge] = useState<Record<string, string>>({});
  const [merging, setMerging] = useState<string | null>(null);
  const [isGroup, setIsGroup] = useState(result.groupNotice);
  const [keepExcerpts, setKeepExcerpts] = useState(settings.keepExcerpts);
  const [keepSample, setKeepSample] = useState(settings.keepSample);
  const [mode, setMode] = useState<'update' | 'new'>('update');
  const [dialog, setDialog] = useState<'discard' | 'replace' | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // O botão Voltar do Android também passa por aqui.
  usePreventRemove(!saved && dialog !== 'discard', () => { if (!saving) setDialog('discard'); });

  const people = useMemo<Person[]>(() => {
    const byName = new Map<string, Person>();
    for (const a of result.authors) if (!merge[a.name]) byName.set(a.name, { name: a.name, messages: a.messages, includes: [] });
    for (const a of result.authors) {
      const target = merge[a.name] ? byName.get(merge[a.name]) : undefined;
      if (target) {
        target.messages += a.messages;
        target.includes.push(a.name);
      }
    }
    return [...byName.values()].sort((a, b) => b.messages - a.messages);
  }, [result.authors, merge]);

  const total = people.reduce((sum, p) => sum + p.messages, 0);
  const cleanTitle = title.trim();
  const same = analyses.find((a) => a.title.trim().toLocaleLowerCase() === cleanTitle.toLocaleLowerCase());
  const { messages } = result;
  const range = messages.length ? { from: messages[0].ts, to: messages[messages.length - 1].ts } : null;

  const join = (from: string, into: string) => {
    setMerge((old) => {
      const next: Record<string, string> = { ...old, [from]: into };
      for (const key of Object.keys(next)) if (next[key] === from) next[key] = into;
      return next;
    });
    if (me === from) setMe(into);
    setMerging(null);
  };
  const separate = (name: string) => setMerge((old) => Object.fromEntries(Object.entries(old).filter(([, into]) => into !== name)));

  const newTitle = () => {
    if (!same) return cleanTitle;
    const used = new Set(analyses.map((a) => a.title.trim().toLocaleLowerCase()));
    let n = 2;
    while (used.has(`${cleanTitle} (${n})`.toLocaleLowerCase())) n++;
    return `${cleanTitle} (${n})`;
  };

  const submit = async (confirmed: boolean) => {
    if (same && mode === 'update' && !confirmed) {
      setDialog('replace');
      return;
    }
    setDialog(null);
    setSaving(true);
    setError(null);
    // Deixa o aviso de "montando" aparecer antes do trabalho pesado.
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      const dataset = buildDataset(messages, { merge, me, isGroup, unrecognizedLines: result.unrecognizedLines, keepExcerpts, sample: keepSample ? DEFAULT_SAMPLE : null });
      let id: number;
      if (same && mode === 'update') {
        id = same.id;
        await replace(id, dataset);
      } else {
        id = await save(newTitle(), dataset);
      }
      setSaved(true);
      setTimeout(() => {
        router.dismissTo('/');
        router.push({ pathname: '/analysis/[id]', params: { id } });
        finish();
      }, 0);
    } catch {
      setSaving(false);
      setError(t.common.saveError);
    }
  };

  if (saving) return <Screen><Loading label={t.review.saving} hint={t.common.computingHint} /></Screen>;

  return (
    <Screen
      title={t.review.title}
      onBack={() => setDialog('discard')}
      scroll={false}
      footer={(
        <>
          {error ? <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
          <Button label={t.review.save} disabled={!cleanTitle || total === 0 || rereading} busy={rereading} onPress={() => submit(false)} />
        </>
      )}
    >
      <FlatList
        data={people}
        keyExtractor={(p) => p.name}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10 }}
        ListHeaderComponent={(
          <View style={{ gap: 14 }}>
            <View>
              <AppText variant="title">{t.review.found(total, people.length)}</AppText>
              {range ? <AppText variant="small" tone="muted">{t.home.range(formatDate(range.from), formatDate(range.to))}</AppText> : null}
              {result.unrecognizedLines > 0 ? <AppText variant="small" tone="muted">{t.review.unrecognized(result.unrecognizedLines)}</AppText> : null}
            </View>
            <Field label={t.review.nameLabel} placeholder={t.review.namePlaceholder} value={title} onChangeText={setTitle} maxLength={80} returnKeyType="done" />
            {same ? (
              <Panel style={{ gap: 6 }}>
                <AppText variant="heading">{t.review.existsTitle}</AppText>
                <Radio label={t.review.update} hint={t.review.updateHint} selected={mode === 'update'} onPress={() => setMode('update')} />
                <Radio label={t.review.saveNew} hint={t.review.saveNewHint} selected={mode === 'new'} onPress={() => setMode('new')} />
              </Panel>
            ) : null}
            {result.dateAmbiguous ? (
              <Panel style={{ gap: 8 }}>
                <AppText variant="heading">{t.review.dateTitle}</AppText>
                <AppText variant="small" tone="muted">{t.review.dateBody}</AppText>
                <Radio label={t.review.dateDMY} selected={result.dateOrder === 'DMY'} onPress={() => changeDateOrder('DMY')} />
                <Radio label={t.review.dateMDY} selected={result.dateOrder === 'MDY'} onPress={() => changeDateOrder('MDY')} />
                <AppText variant="small" tone={rereadFailed ? 'danger' : 'muted'} accessibilityLiveRegion="polite">
                  {rereadFailed ? t.importing.errors.unreadable.title
                    : rereading ? t.importing.reading
                      : range ? t.review.dateRange(formatDate(range.from), formatDate(range.to)) : t.review.dateHint}
                </AppText>
              </Panel>
            ) : null}
            {people.length === 2 ? (
              <Panel style={{ paddingVertical: 10 }}>
                <ToggleRow label={t.review.isGroup} hint={t.review.isGroupHint} value={isGroup} onChange={setIsGroup} />
              </Panel>
            ) : null}
            <View style={{ marginTop: 4 }}>
              <AppText variant="heading">{t.review.peopleTitle}</AppText>
              <AppText variant="small" tone="muted">{t.review.peopleHint}</AppText>
            </View>
          </View>
        )}
        ListFooterComponent={(
          <Panel style={{ marginTop: 4 }}>
            <AppText variant="heading">{t.options.text}</AppText>
            <ToggleRow label={t.options.keepExcerpts} hint={t.options.keepExcerptsHint} value={keepExcerpts} onChange={setKeepExcerpts} />
            <ToggleRow label={t.options.keepSample} hint={t.options.keepSampleHint} value={keepSample} onChange={setKeepSample} />
          </Panel>
        )}
        renderItem={({ item }) => (
          <PersonCard
            person={item} isMe={item.name === me} canMerge={people.length > 1}
            onMe={() => setMe(item.name === me ? null : item.name)} onMerge={() => setMerging(item.name)} onSeparate={() => separate(item.name)}
          />
        )}
      />
      {merging !== null ? (
        <Sheet title={t.review.mergeTitle(merging)} body={t.review.mergeBody} onClose={() => setMerging(null)}>
          <FlatList
            style={{ flexGrow: 0, flexShrink: 1 }}
            data={people.filter((p) => p.name !== merging)}
            keyExtractor={(p) => p.name}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" onPress={() => join(merging, item.name)} style={({ pressed }) => ({ minHeight: 56, justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}>
                <AppText variant="strong">{item.name}</AppText>
                <AppText variant="small" tone="muted">{t.common.messages(item.messages)}</AppText>
              </Pressable>
            )}
          />
        </Sheet>
      ) : null}
      {dialog === 'replace' && same ? (
        <Dialog title={t.review.updateConfirmTitle} body={t.review.updateConfirmBody(same.title)} confirm={t.review.updateConfirm} onConfirm={() => submit(true)} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === 'discard' ? (
        <Dialog danger title={t.review.discardTitle} body={t.review.discardBody} confirm={t.review.discard} cancel={t.review.keep} onConfirm={goBack} onClose={() => setDialog(null)} />
      ) : null}
    </Screen>
  );
}

function PersonCard({ person, isMe, canMerge, onMe, onMerge, onSeparate }: {
  person: Person; isMe: boolean; canMerge: boolean; onMe(): void; onMerge(): void; onSeparate(): void;
}) {
  const colors = useColors();
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 20, borderBottomLeftRadius: 5, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 }}>
      <AppText variant="strong">{person.name}</AppText>
      <AppText variant="small" tone="muted">{t.common.messages(person.messages)}</AppText>
      {person.includes.length ? <AppText variant="small" tone="second">{t.review.merged(joinNames(person.includes))}</AppText> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginLeft: -14 }}>
        <Chip icon={isMe ? 'check' : undefined} label={t.review.isMe} accessibilityLabel={t.review.meA11y(person.name)} selected={isMe} onPress={onMe} />
        {canMerge ? <Chip label={t.review.merge} accessibilityLabel={t.review.mergeA11y(person.name)} selected={false} onPress={onMerge} /> : null}
        {person.includes.length ? <Chip label={t.review.unmerge} accessibilityLabel={t.review.unmergeA11y(person.name)} selected={false} onPress={onSeparate} /> : null}
      </View>
    </View>
  );
}
