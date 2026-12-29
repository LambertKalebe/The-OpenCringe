import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/strings';

import { Button } from './controls';
import { AppText } from './text';
import { useColors } from './theme';

function Overlay({ onClose, children, bottom }: { onClose(): void; children: ReactNode; bottom?: boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView
        behavior="padding"
        style={{
          flex: 1, justifyContent: bottom ? 'flex-end' : 'center', alignItems: 'center', backgroundColor: 'rgba(10, 7, 22, 0.72)',
          paddingTop: insets.top + 24, paddingHorizontal: bottom ? 0 : 20, paddingBottom: bottom ? 0 : insets.bottom + 24,
        }}
      >
        <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} />
        <View
          accessibilityViewIsModal
          style={{
            width: '100%', maxWidth: 480, flexShrink: 1, backgroundColor: colors.surface, padding: 20,
            borderRadius: 26, borderBottomLeftRadius: bottom ? 0 : 6, borderBottomRightRadius: bottom ? 0 : 26,
            paddingBottom: bottom ? insets.bottom + 16 : 20,
          }}
        >
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Dialog({ title, body, children, confirm, onConfirm, onClose, cancel = t.common.cancel, danger, busy, disabled, error }: {
  title: string; body?: string; children?: ReactNode; confirm: string; onConfirm(): void; onClose(): void;
  cancel?: string; danger?: boolean; busy?: boolean; disabled?: boolean; error?: string | null;
}) {
  return (
    <Overlay onClose={busy ? () => undefined : onClose}>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 14 }} keyboardShouldPersistTaps="handled">
        <AppText variant="heading" style={{ fontSize: 21, lineHeight: 27 }}>{title}</AppText>
        {body ? <AppText tone="muted">{body}</AppText> : null}
        {children}
        {error ? <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
        <View style={{ gap: 8, marginTop: 6 }}>
          <Button label={confirm} kind={danger ? 'danger' : 'primary'} onPress={onConfirm} busy={busy} disabled={disabled} />
          <Button label={cancel} kind="plain" onPress={onClose} disabled={busy} />
        </View>
      </ScrollView>
    </Overlay>
  );
}

/** Folha que sobe de baixo; o conteúdo cuida da própria rolagem. */
export function Sheet({ title, body, children, onClose }: { title: string; body?: string; children: ReactNode; onClose(): void }) {
  return (
    <Overlay onClose={onClose} bottom>
      <View style={{ gap: 6, marginBottom: 12 }}>
        <AppText variant="heading">{title}</AppText>
        {body ? <AppText variant="small" tone="muted">{body}</AppText> : null}
      </View>
      {children}
      <Button label={t.common.close} kind="plain" onPress={onClose} style={{ marginTop: 8 }} />
    </Overlay>
  );
}
