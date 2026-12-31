import * as SystemUI from 'expo-system-ui';
import { createContext, use, useEffect, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

import { useThemeMode } from '@/store/provider';
import type { CardTheme } from '@/store/types';

/** Oito cores conferidas para daltonismo e contraste em cada tema, nesta ordem. A última é "outros". */
const PEOPLE_DARK = ['#E8622C', '#1B9E93', '#8F7AE8', '#C98A12', '#D55181', '#3987E5', '#4F9A3A', '#B565C4'];
const PEOPLE_LIGHT = ['#E0561F', '#07938A', '#7257D6', '#B87A00', '#CF3F77', '#2A78D6', '#3F8A2C', '#A04BB3'];

export const dark = {
  scheme: 'dark' as 'dark' | 'light',
  background: '#17122B',
  surface: '#211A3B',
  raised: '#2D2550',
  line: '#3B3262',
  text: '#FFF4EA',
  muted: '#BDB3D6',
  /** laranja da marca, para fundos */
  accent: '#FF7A45',
  onAccent: '#17122B',
  /** laranja para texto e ícones sobre o fundo */
  accentText: '#FF9566',
  second: '#5FD3C6',
  danger: '#FF9C9C',
  onDanger: '#3A0A12',
  people: PEOPLE_DARK,
  others: '#8A82A6',
  /** do vazio ao máximo */
  heat: ['#2D2550', '#57324F', '#843F4B', '#B24F46', '#DB6340', '#FF7A45'],
};

export type Colors = typeof dark;

export const light: Colors = {
  scheme: 'light',
  background: '#FFF3E6',
  surface: '#FFFDF9',
  raised: '#FBE6D3',
  line: '#EBD3BE',
  text: '#2A1F3D',
  muted: '#65587A',
  accent: '#FF7A45',
  onAccent: '#17122B',
  accentText: '#AD3E0C',
  second: '#0B6F67',
  danger: '#A8232F',
  onDanger: '#FFFFFF',
  people: PEOPLE_LIGHT,
  others: '#857A94',
  heat: ['#F6E7D9', '#FBC9AB', '#F6A67D', '#E98052', '#CC5A2B', '#9C3A10'],
};

/** Cores das imagens compartilhadas, que não seguem o tema da tela. */
export const CARD_PALETTES: Record<CardTheme, Colors> = {
  night: dark,
  paper: light,
  mint: {
    ...light, background: '#D6F1E6', surface: '#F2FCF8', raised: '#BCE4D5', line: '#A5D6C4', text: '#12332B', muted: '#3F6459',
    accent: '#0B7A6E', accentText: '#0B6257', heat: ['#BCE4D5', '#8FD0BB', '#5DB79F', '#2F9A85', '#0B7A6E', '#07564D'],
  },
};

const Context = createContext<Colors>(dark);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const mode = useThemeMode();
  const system = useColorScheme();
  const colors = (mode === 'system' ? system : mode) === 'light' ? light : dark;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    // Leva a escolha para as partes do Android (barra de navegação, teclado, seleção).
    Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);
  }, [mode]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);

  return <Context value={colors}>{children}</Context>;
}

export const useColors = () => use(Context);

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const MAX_WIDTH = 560;
