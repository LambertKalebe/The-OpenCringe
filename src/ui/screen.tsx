import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/strings';

import { Button, IconButton } from './controls';
import { Mascot } from './mascot';
import { AppText } from './text';
import { MAX_WIDTH, space, useColors } from './theme';

export function useGoBack() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace('/'));
}

export function Header({ title, actions, onBack }: { title: string; actions?: ReactNode; onBack?(): void }) {
  const goBack = useGoBack();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 4, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
      <IconButton icon="back" label={t.common.back} onPress={onBack ?? goBack} />
      <AppText variant="heading" numberOfLines={2} maxFontSizeMultiplier={1.4} style={{ flex: 1, fontSize: 20, marginHorizontal: 4 }}>{title}</AppText>
      {actions}
    </View>
  );
}

interface ScreenProps {
  title?: string;
  actions?: ReactNode;
  onBack?(): void;
  children: ReactNode;
  /** fica fixo abaixo do título */
  top?: ReactNode;
  /** fica fixo no rodapé */
  footer?: ReactNode;
  /** o conteúdo tem a própria lista */
  scroll?: boolean;
}

export function Screen({ title, actions, onBack, children, top, footer, scroll = true }: ScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottom = footer ? space.l : insets.bottom + space.xl;
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}
    >
      {title !== undefined ? <Header title={title} actions={actions} onBack={onBack} /> : null}
      {top}
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1, padding: space.l, paddingTop: title === undefined ? space.l : space.s, paddingBottom: bottom, gap: space.m,
            width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center',
          }}
        >
          {children}
        </ScrollView>
      ) : <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>{children}</View>}
      {footer ? (
        <View style={{ padding: space.l, paddingTop: space.m, paddingBottom: insets.bottom + space.m, gap: space.s, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Loading({ label = t.common.loading, hint }: { label?: string; hint?: string }) {
  const colors = useColors();
  return (
    <View accessibilityLiveRegion="polite" style={{ flex: 1, minHeight: 260, alignItems: 'center', justifyContent: 'center', gap: 14, padding: space.xl }}>
      <ActivityIndicator size="large" color={colors.accent} />
      <AppText variant="strong" style={{ textAlign: 'center' }}>{label}</AppText>
      {hint ? <AppText variant="small" tone="muted" style={{ textAlign: 'center' }}>{hint}</AppText> : null}
    </View>
  );
}

export function Message({ title, body, action, onAction, secondary, onSecondary, mascot = true }: {
  title: string; body?: string; action?: string; onAction?(): void; secondary?: string; onSecondary?(): void; mascot?: boolean;
}) {
  return (
    <View style={{ flex: 1, minHeight: 260, justifyContent: 'center', gap: 12, padding: space.s }}>
      {mascot ? <Mascot size={104} /> : null}
      <AppText variant="title" style={{ marginTop: 8 }}>{title}</AppText>
      {body ? <AppText tone="muted">{body}</AppText> : null}
      {action && onAction ? <Button label={action} onPress={onAction} style={{ marginTop: 10 }} /> : null}
      {secondary && onSecondary ? <Button label={secondary} kind="secondary" onPress={onSecondary} /> : null}
    </View>
  );
}
