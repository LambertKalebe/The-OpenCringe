import { SplashScreen, Stack, usePathname, useRootNavigationState, useRouter, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ImportProvider, useImport } from '@/store/import-flow';
import { StoreProvider, useLanguageMode, useStoreStatus } from '@/store/provider';
import { t } from '@/strings';
import { LockGate } from '@/ui/lock-gate';
import { Message, Screen } from '@/ui/screen';
import { ThemeProvider, useColors } from '@/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <Screen>
        <Message title={t.common.genericError} body={t.common.screenError} action={t.common.tryAgain} onAction={() => { void retry(); }} />
      </Screen>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <ThemeProvider>
          <Localized />
        </ThemeProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

/** Trocar o idioma remonta tudo: os textos são lidos fora do React, que guardaria os antigos. */
function Localized() {
  const language = useLanguageMode();
  return <App key={language} />;
}

function App() {
  const colors = useColors();
  const { status, retry } = useStoreStatus();

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync().catch(() => undefined);
  }, [status]);

  if (status === 'loading') return null;
  if (status === 'error') {
    return (
      <Screen>
        <Message title={t.common.genericError} body={t.common.storageError} action={t.common.tryAgain} onAction={retry} />
      </Screen>
    );
  }
  return (
    <ImportProvider>
      <StatusBar style={colors.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'fade_from_bottom' }} />
      <ImportGate />
      <LockGate />
    </ImportProvider>
  );
}

const FLOW = ['/import', '/review'];

/** Leva cada arquivo novo à tela de importação, de onde quer que o app esteja, e limpa a memória ao sair dela. */
function ImportGate() {
  const router = useRouter();
  const pathname = usePathname();
  const mounted = Boolean(useRootNavigationState()?.key);
  const { state, session, finish } = useImport();
  const shown = useRef(0);
  const last = useRef(pathname);
  const { phase } = state;

  useEffect(() => {
    if (!mounted || session === shown.current || phase === 'idle') return;
    shown.current = session;
    // Sem empilhar: um envio durante a conferência substitui a importação anterior.
    if (FLOW.includes(pathname)) router.replace('/import');
    else router.push('/import');
  }, [mounted, session, phase, pathname, router]);

  useEffect(() => {
    const left = FLOW.includes(last.current) && !FLOW.includes(pathname);
    last.current = pathname;
    if (left && phase !== 'idle') finish();
  }, [pathname, phase, finish]);

  return null;
}
