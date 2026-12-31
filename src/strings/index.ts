import { getLocales } from 'expo-localization';

import type { LanguageMode } from '@/store/types';

import { en } from './en';
import { setFormatLanguage } from './format';
import { ptBR } from './pt-BR';

export type { Strings } from './pt-BR';
export type Language = 'pt' | 'en';

const systemLanguage = (): Language => (getLocales()[0]?.languageCode === 'pt' ? 'pt' : 'en');

let current: Language = systemLanguage();
setFormatLanguage(current);

/** A tela inteira é remontada na troca (chave em _layout.tsx); por isso não há contexto. */
export function setLanguage(mode: LanguageMode): void {
  current = mode === 'system' ? systemLanguage() : mode;
  setFormatLanguage(current);
}

export const getLanguage = (): Language => current;

const all = { pt: ptBR, en };

/** Para outro idioma: criar um arquivo que cumpra `Strings` e registrar acima. */
export const t: typeof ptBR = new Proxy(ptBR, { get: (_, key) => all[current][key as keyof typeof ptBR] });
