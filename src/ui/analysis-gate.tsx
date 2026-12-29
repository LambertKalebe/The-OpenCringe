import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import type { LoadedAnalysis } from '@/store/provider';
import { useAnalysis } from '@/store/use-analysis';
import { t } from '@/strings';

import { Loading, Message, Screen } from './screen';

/** Carregando, erro e "não encontrada" iguais em todas as telas de uma análise. */
export function AnalysisGate({ id, title, children }: { id: string | undefined; title: string; children(analysis: LoadedAnalysis): ReactNode }) {
  const router = useRouter();
  const state = useAnalysis(Number(id));
  if (state.status === 'ready') return children(state);
  return (
    <Screen title={title}>
      {state.status === 'loading' ? <Loading /> : null}
      {state.status === 'missing' ? (
        <Message title={t.common.notFoundTitle} body={t.common.notFoundBody} action={t.common.goHome} onAction={() => router.dismissTo('/')} />
      ) : null}
      {state.status === 'error' ? (
        <Message title={t.common.genericError} body={t.common.storageError} action={t.common.tryAgain} onAction={state.retry} secondary={t.common.goHome} onSecondary={() => router.dismissTo('/')} />
      ) : null}
    </Screen>
  );
}
