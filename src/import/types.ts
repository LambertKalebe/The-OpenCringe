import type { DateOrder, ParseResult } from '@/core/types';

export interface ImportSource { uri: string; name: string | null }

export interface ReadOptions {
  /** 0 a 1 */
  onProgress?: (p: number) => void;
  signal?: AbortSignal;
  dateOrder?: DateOrder;
}

export type ReadResult = ParseResult & { suggestedTitle: string };

export type ImportErrorCode =
  | 'not-chat' | 'empty' | 'zip-without-chat' | 'zip-broken' | 'too-large' | 'unreadable' | 'cancelled';

const MESSAGES: Record<ImportErrorCode, string> = {
  'not-chat': 'Este arquivo não parece ser uma conversa exportada do WhatsApp.',
  empty: 'Esta conversa não tem nenhuma mensagem.',
  'zip-without-chat': 'Não há nenhuma conversa dentro deste arquivo zip.',
  'zip-broken': 'Não foi possível abrir este zip. Tente exportar a conversa de novo.',
  'too-large': 'Esta conversa é grande demais para ser lida no aparelho.',
  unreadable: 'Não foi possível ler este arquivo. Tente exportar a conversa de novo.',
  cancelled: 'Leitura cancelada.',
};

export class ImportError extends Error {
  readonly code: ImportErrorCode;

  constructor(code: ImportErrorCode, message: string = MESSAGES[code]) {
    super(message);
    this.name = 'ImportError';
    this.code = code;
  }
}

export const MAX_TEXT_BYTES = 300 * 1024 * 1024;
