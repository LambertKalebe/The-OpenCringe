import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, StyleSheet, View } from 'react-native';

import { useStore } from '@/store/provider';
import { t } from '@/strings';

import { Button } from './controls';
import { Mascot } from './mascot';
import { AppText } from './text';
import { useColors } from './theme';

/** Sair para escolher um arquivo ou compartilhar não deve pedir a digital de novo. */
const GRACE_MS = 20_000;

/** O aparelho ainda tem algum jeito de confirmar quem é? */
export const canLock = async (): Promise<boolean> => (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;

export const authenticate = async (): Promise<boolean> => (await LocalAuthentication.authenticateAsync({ promptMessage: t.lock.prompt })).success;

/**
 * Cobre o app sem desmontar as telas: uma importação em andamento continua.
 * Se a pessoa tirou a senha do próprio Android, não há mais o que pedir e o app abre.
 */
export function LockGate() {
  const colors = useColors();
  const { settings: { lock } } = useStore();
  const [locked, setLocked] = useState(lock);
  const [busy, setBusy] = useState(false);
  const asking = useRef(false);
  const left = useRef<number | null>(null);

  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    setBusy(true);
    try {
      if (!(await canLock()) || (await authenticate())) setLocked(false);
    } catch {
      // Continua bloqueado; o botão tenta de novo.
    }
    asking.current = false;
    setBusy(false);
  }, []);

  useEffect(() => {
    if (!lock) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (asking.current) return;
      if (state === 'background') {
        left.current = Date.now();
      } else if (state === 'active' && left.current !== null) {
        if (Date.now() - left.current > GRACE_MS) setLocked(true);
        left.current = null;
      }
    });
    return () => subscription.remove();
  }, [lock]);

  useEffect(() => {
    if (!lock || !locked) return;
    // Depois do primeiro desenho, para o aviso do sistema abrir sobre a tela coberta.
    const timer = setTimeout(() => { void unlock(); }, 300);
    return () => clearTimeout(timer);
  }, [lock, locked, unlock]);

  if (!lock || !locked) return null;
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />
      <Modal visible animationType="none" onRequestClose={() => undefined} statusBarTranslucent navigationBarTranslucent>
        <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: 28, gap: 14 }}>
          <Mascot size={110} />
          <AppText variant="title">{t.lock.title}</AppText>
          <AppText tone="muted">{t.lock.body}</AppText>
          <Button icon="lock" label={t.lock.unlock} onPress={() => { void unlock(); }} busy={busy} />
        </View>
      </Modal>
    </>
  );
}
