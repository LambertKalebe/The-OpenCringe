import { Text, type TextProps, type TextStyle } from 'react-native';

import { useColors, type Colors } from './theme';

const VARIANTS = {
  hero: { fontSize: 58, lineHeight: 62, fontWeight: '800', letterSpacing: -2 },
  big: { fontSize: 34, lineHeight: 39, fontWeight: '800', letterSpacing: -1 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '800', letterSpacing: -0.5 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  strong: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  tiny: { fontSize: 12, lineHeight: 16 },
} satisfies Record<string, TextStyle>;

export interface AppTextProps extends TextProps {
  variant?: keyof typeof VARIANTS;
  tone?: 'text' | 'muted' | 'accentText' | 'second' | 'danger' | 'onAccent' | 'onDanger';
}

export function AppText({ variant = 'body', tone = 'text', style, ...rest }: AppTextProps) {
  const colors = useColors();
  const large = variant === 'hero' || variant === 'big';
  return (
    <Text
      // Números enormes já são legíveis; crescer sem limite os cortaria.
      maxFontSizeMultiplier={large ? 1.35 : 2}
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      {...rest}
      style={[VARIANTS[variant], { color: colors[tone satisfies keyof Colors] }, style]}
    />
  );
}
