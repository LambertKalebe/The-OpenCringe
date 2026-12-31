import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { pickSource } from '@/import/incoming';
import { useImport } from '@/store/import-flow';
import { useStore } from '@/store/provider';
import type { AnalysisSummary } from '@/store/types';
import { t } from '@/strings';
import { formatDate, joinNames } from '@/strings/format';
import { Button, Field, IconButton, LinkRow } from '@/ui/controls';
import { Dialog, Sheet } from '@/ui/dialog';
import { Mascot } from '@/ui/mascot';
import { Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { useColors } from '@/ui/theme';

type Action = { kind: 'menu' | 'rename' | 'remove'; item: AnalysisSummary };

export default function Home() {
  const { settings, analyses } = useStore();
  const router = useRouter();
  const { startPicked, incoming } = useImport();
  const [action, setAction] = useState<Action | null>(null);
  const [picking, setPicking] = useState(false);
  const [pickFailed, setPickFailed] = useState(false);

  if (!settings.onboarded) return <Redirect href="/welcome" />;

  const pick = async () => {
    setPicking(true);
    setPickFailed(false);
    try {
      const source = await pickSource();
      if (source) startPicked(source);
    } catch {
      setPickFailed(true);
    }
    setPicking(false);
  };

  return (
    <Screen
      scroll={false}
      footer={(
        <>
          {incoming === 'resolving' ? <AppText variant="small" tone="muted" accessibilityLiveRegion="polite">{t.importing.resolving}…</AppText> : null}
          {pickFailed ? <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">{t.home.pickError}</AppText> : null}
          <Button icon="plus" label={t.home.import} onPress={pick} busy={picking} />
        </>
      )}
    >
      <FlatList
        data={analyses}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12, flexGrow: 1 }}
        ListHeaderComponent={(
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 }}>
              <Mascot size={38} />
              <AppText variant="strong" style={{ flex: 1, fontSize: 18 }} maxFontSizeMultiplier={1.4}>{t.appName}</AppText>
              <IconButton icon="help" label={t.home.guide} onPress={() => router.push('/guide')} />
              <IconButton icon="settings" label={t.home.settings} onPress={() => router.push('/settings')} />
            </View>
            {analyses.length ? <AppText variant="big" accessibilityRole="header" style={{ marginTop: 14, marginBottom: 4 }}>{t.home.title}</AppText> : null}
            {analyses.length > 1 ? <LinkRow icon="chart" label={t.overview.open} hint={t.overview.openHint} onPress={() => router.push('/overview')} /> : null}
          </View>
        )}
        ListEmptyComponent={(
          <View style={{ flex: 1, justifyContent: 'center', gap: 14, paddingBottom: 24 }}>
            <Mascot size={132} />
            <AppText variant="big" accessibilityRole="header" style={{ marginTop: 6 }}>{t.home.emptyTitle}</AppText>
            <AppText tone="muted">{t.home.emptyBody}</AppText>
            <Button kind="secondary" icon="help" label={t.home.guide} onPress={() => router.push('/guide')} style={{ marginTop: 6 }} />
          </View>
        )}
        renderItem={({ item }) => (
          <AnalysisRow
            item={item}
            onOpen={() => router.push({ pathname: '/analysis/[id]', params: { id: item.id } })}
            onMenu={() => setAction({ kind: 'menu', item })}
          />
        )}
      />
      {action?.kind === 'menu' ? (
        <Sheet title={action.item.title} onClose={() => setAction(null)}>
          <LinkRow icon="edit" label={t.home.rename} onPress={() => setAction({ kind: 'rename', item: action.item })} />
          <LinkRow icon="trash" label={t.home.remove} onPress={() => setAction({ kind: 'remove', item: action.item })} />
        </Sheet>
      ) : null}
      {action?.kind === 'rename' ? <RenameDialog item={action.item} onClose={() => setAction(null)} /> : null}
      {action?.kind === 'remove' ? <RemoveDialog item={action.item} onClose={() => setAction(null)} /> : null}
    </Screen>
  );
}

function AnalysisRow({ item, onOpen, onMenu }: { item: AnalysisSummary; onOpen(): void; onMenu(): void }) {
  const colors = useColors();
  const range = item.range ? t.home.range(formatDate(item.range.from), formatDate(item.range.to)) : '';
  const people = item.names.length > 3 ? t.home.people(item.names.length) : joinNames(item.names);
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 24, borderBottomLeftRadius: 6, flexDirection: 'row', alignItems: 'flex-start' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title}. ${people}. ${t.common.messages(item.total)}. ${range}`}
        accessibilityActions={[{ name: 'longpress', label: t.home.more(item.title) }]}
        onAccessibilityAction={onMenu}
        onPress={onOpen}
        onLongPress={onMenu}
        style={({ pressed }) => ({ flex: 1, padding: 18, paddingRight: 0, gap: 3, opacity: pressed ? 0.65 : 1 })}
      >
        <AppText variant="heading" accessibilityRole="text" numberOfLines={2}>{item.title}</AppText>
        <AppText variant="small" tone="muted" numberOfLines={2}>{people}</AppText>
        <AppText variant="strong" tone="accentText" style={{ marginTop: 6 }}>{t.common.messages(item.total)}</AppText>
        <AppText variant="small" tone="muted">{range}</AppText>
      </Pressable>
      <View style={{ paddingTop: 8, paddingRight: 6 }}>
        <IconButton icon="more" label={t.home.more(item.title)} onPress={onMenu} color={colors.muted} />
      </View>
    </View>
  );
}

function RenameDialog({ item, onClose }: { item: AnalysisSummary; onClose(): void }) {
  const { rename } = useStore();
  const [title, setTitle] = useState(item.title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = title.trim();
  const submit = async () => {
    if (!clean) return;
    setBusy(true);
    try {
      await rename(item.id, clean);
      onClose();
    } catch {
      setBusy(false);
      setError(t.common.saveError);
    }
  };
  return (
    <Dialog title={t.home.renameTitle} confirm={t.common.save} onConfirm={submit} onClose={onClose} busy={busy} disabled={!clean} error={error}>
      <Field label={t.home.renameLabel} value={title} onChangeText={setTitle} autoFocus maxLength={80} returnKeyType="done" onSubmitEditing={submit} />
    </Dialog>
  );
}

function RemoveDialog({ item, onClose }: { item: AnalysisSummary; onClose(): void }) {
  const { remove } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true);
    try {
      await remove(item.id);
      onClose();
    } catch {
      setBusy(false);
      setError(t.common.storageError);
    }
  };
  return (
    <Dialog danger title={t.home.removeTitle} body={t.home.removeBody(item.title)} confirm={t.home.removeConfirm} onConfirm={submit} onClose={onClose} busy={busy} error={error} />
  );
}
