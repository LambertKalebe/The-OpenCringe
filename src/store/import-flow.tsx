import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { DateOrder } from '@/core/types';
import { discardSource, useIncomingChat } from '@/import/incoming';
import { ImportError, readChat } from '@/import/read-chat';

import type { ShareError } from '@/import/shared-choice';

import { useStore } from './provider';

type Source = Parameters<typeof readChat>[0];
export type ReadResult = Awaited<ReturnType<typeof readChat>>;
export type ImportErrorCode = ImportError['code'] | 'incoming';
type Origin = 'picked' | 'incoming';

/** As mensagens lidas só existem aqui, na memória, até salvar ou cancelar. */
export type ImportState =
  | { phase: 'idle' }
  | { phase: 'reading'; progress: number }
  | { phase: 'error'; code: ImportErrorCode; message?: ShareError; canRetry: boolean }
  | { phase: 'ready'; result: ReadResult; rereading: boolean; rereadFailed: boolean };

interface ImportContext {
  state: ImportState;
  /** muda a cada arquivo novo */
  session: number;
  /** há uma conversa compartilhada esperando ou chegando */
  incoming: 'none' | 'resolving' | 'waiting';
  startPicked(source: Source): void;
  retry(): void;
  changeDateOrder(order: DateOrder): void;
  /** larga as mensagens e o arquivo temporário; serve para cancelar e para depois de salvar */
  finish(): void;
}

const Context = createContext<ImportContext | null>(null);

interface Job { source: Source; origin: Origin; abort: AbortController }

export function ImportProvider({ children }: { children: ReactNode }) {
  const { settings: { onboarded } } = useStore();
  const incoming = useIncomingChat();
  const { source: incomingSource, error: incomingError, clear: clearIncoming } = incoming;
  const [state, setState] = useState<ImportState>({ phase: 'idle' });
  const [session, setSession] = useState(0);
  const job = useRef<Job | null>(null);
  const taken = useRef<Source | null>(null);

  const release = useCallback(() => {
    const old = job.current;
    job.current = null;
    if (!old) return;
    old.abort.abort();
    if (old.origin === 'picked') {
      Promise.resolve(discardSource(old.source)).catch(() => undefined);
    } else if (taken.current === old.source) {
      clearIncoming();
    }
  }, [clearIncoming]);

  const read = useCallback(async (source: Source, origin: Origin) => {
    const abort = new AbortController();
    job.current = { source, origin, abort };
    setState({ phase: 'reading', progress: 0 });
    let shown = 0;
    try {
      const result = await readChat(source, {
        signal: abort.signal,
        onProgress: (value) => {
          if (abort.signal.aborted || value - shown < 0.02) return;
          shown = value;
          setState({ phase: 'reading', progress: Math.min(1, value) });
        },
      });
      if (!abort.signal.aborted) setState({ phase: 'ready', result, rereading: false, rereadFailed: false });
    } catch (error) {
      if (abort.signal.aborted) return;
      setState({ phase: 'error', code: error instanceof ImportError ? error.code : 'unreadable', canRetry: true });
    }
  }, []);

  const start = useCallback((source: Source, origin: Origin) => {
    release();
    setSession((n) => n + 1);
    void read(source, origin);
  }, [release, read]);

  // Espera as boas-vindas terminarem; `taken` impede importar duas vezes o mesmo envio.
  useEffect(() => {
    if (!incomingSource) {
      taken.current = null;
      return;
    }
    if (!onboarded || taken.current === incomingSource) return;
    const timer = setTimeout(() => {
      // Antes de `start`: largar a importação anterior não pode apagar o arquivo que acabou de chegar.
      taken.current = incomingSource;
      start(incomingSource, 'incoming');
    }, 0);
    return () => clearTimeout(timer);
  }, [incomingSource, onboarded, start]);

  useEffect(() => {
    if (!incomingError || !onboarded) return;
    const timer = setTimeout(() => {
      release();
      setSession((n) => n + 1);
      setState({ phase: 'error', code: 'incoming', message: incomingError, canRetry: false });
      clearIncoming();
    }, 0);
    return () => clearTimeout(timer);
  }, [incomingError, onboarded, release, clearIncoming]);

  const value = useMemo<ImportContext>(() => ({
    state,
    session,
    incoming: incomingSource ? 'waiting' : incoming.isResolving ? 'resolving' : 'none',
    startPicked: (source) => start(source, 'picked'),
    retry() {
      if (job.current) void read(job.current.source, job.current.origin);
    },
    changeDateOrder(dateOrder) {
      const current = job.current;
      if (!current || state.phase !== 'ready' || state.rereading || state.result.dateOrder === dateOrder) return;
      const { result } = state;
      setState({ phase: 'ready', result, rereading: true, rereadFailed: false });
      readChat(current.source, { signal: current.abort.signal, dateOrder }).then(
        (next) => {
          // A releitura com ordem escolhida pode não se dizer ambígua; a opção precisa continuar na tela.
          if (job.current === current) setState({ phase: 'ready', result: { ...next, dateAmbiguous: true }, rereading: false, rereadFailed: false });
        },
        () => {
          if (job.current === current) setState({ phase: 'ready', result, rereading: false, rereadFailed: true });
        },
      );
    },
    finish() {
      release();
      setState({ phase: 'idle' });
    },
  }), [state, session, incomingSource, incoming.isResolving, start, read, release]);

  return <Context value={value}>{children}</Context>;
}

export function useImport(): ImportContext {
  const value = use(Context);
  if (!value) throw new Error('useImport fora de ImportProvider');
  return value;
}
