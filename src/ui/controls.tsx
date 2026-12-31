import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Switch, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { t } from '@/strings';

import { Icon, type IconName } from './icons';
import { AppText } from './text';
import { useColors } from './theme';

const pressed = (state: { pressed: boolean }): ViewStyle => ({ opacity: state.pressed ? 0.65 : 1 });

interface ButtonProps {
  label: string;
  onPress(): void;
  kind?: 'primary' | 'secondary' | 'plain' | 'danger';
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, kind = 'primary', icon, disabled = false, busy = false, style }: ButtonProps) {
  const colors = useColors();
  const look = {
    primary: { bg: colors.accent, tone: 'onAccent' },
    secondary: { bg: colors.raised, tone: 'text' },
    plain: { bg: 'transparent', tone: 'accentText' },
    danger: { bg: colors.danger, tone: 'onDanger' },
  } as const;
  const { bg, tone } = look[kind];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={(state) => [
        {
          minHeight: 52, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 18, borderBottomLeftRadius: kind === 'plain' ? 18 : 5,
          backgroundColor: disabled ? colors.raised : bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
        },
        pressed(state), style,
      ]}
    >
      {busy ? <ActivityIndicator color={colors[tone]} /> : icon ? <Icon name={icon} size={20} color={disabled ? colors.muted : colors[tone]} /> : null}
      <AppText variant="strong" tone={disabled ? 'muted' : tone} style={{ textAlign: 'center', flexShrink: 1 }}>{label}</AppText>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, color, disabled = false }: { icon: IconName; label: string; onPress(): void; color?: string; disabled?: boolean }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={(state) => [{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }, pressed(state)]}
    >
      <Icon name={icon} color={disabled ? colors.line : color ?? colors.text} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, accessibilityLabel, dot, icon }: {
  label: string; selected: boolean; onPress(): void; accessibilityLabel?: string; dot?: string; icon?: IconName;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={(state) => [{ minHeight: 48, justifyContent: 'center' }, pressed(state)]}
    >
      <View
        style={{
          minHeight: 36, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8,
          backgroundColor: selected ? colors.text : colors.raised,
        }}
      >
        {dot ? <Dot color={dot} /> : null}
        {icon ? <Icon name={icon} size={16} color={selected ? colors.background : colors.muted} /> : null}
        <AppText variant="small" numberOfLines={1} style={{ color: selected ? colors.background : colors.text, fontWeight: '600', maxWidth: 200 }}>{label}</AppText>
      </View>
    </Pressable>
  );
}

export function Dot({ color }: { color: string }) {
  return <View style={{ flexShrink: 0, width: 12, height: 12, borderRadius: 6, borderBottomLeftRadius: 1, backgroundColor: color }} />;
}

export function Stepper({ value, what, onChange, canDecrease, canIncrease }: {
  value: string; what: string; onChange(direction: -1 | 1): void; canDecrease: boolean; canIncrease: boolean;
}) {
  const colors = useColors();
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.raised, borderRadius: 16 }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={what}
      accessibilityValue={{ text: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'increment' && canIncrease) onChange(1);
        if (nativeEvent.actionName === 'decrement' && canDecrease) onChange(-1);
      }}
    >
      <IconButton icon="minus" label={t.common.decrease(what)} disabled={!canDecrease} onPress={() => onChange(-1)} />
      <AppText variant="strong" style={{ minWidth: 58, textAlign: 'center' }}>{value}</AppText>
      <IconButton icon="plus" label={t.common.increase(what)} disabled={!canIncrease} onPress={() => onChange(1)} />
    </View>
  );
}

export function ToggleRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange(value: boolean): void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}
    >
      <View style={{ flex: 1 }}>
        <AppText variant="strong">{label}</AppText>
        {hint ? <AppText variant="small" tone="muted">{hint}</AppText> : null}
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" aria-hidden>
        <Switch value={value} trackColor={{ true: colors.accent, false: colors.line }} thumbColor={value ? '#FFFDF9' : colors.muted} />
      </View>
    </Pressable>
  );
}

export function Field({ label, error, style, ...input }: TextInputProps & { label: string; error?: string | null }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="small" tone="muted">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        selectionColor={colors.accent}
        maxFontSizeMultiplier={2}
        {...input}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          {
            minHeight: 52, borderRadius: 14, borderWidth: 2, borderColor: error ? colors.danger : focused ? colors.accent : colors.line,
            paddingHorizontal: 14, paddingVertical: 10, color: colors.text, backgroundColor: colors.background, fontSize: 17,
          },
          style,
        ]}
      />
      {error ? <AppText variant="small" tone="danger" accessibilityLiveRegion="polite">{error}</AppText> : null}
    </View>
  );
}

export function Radio({ label, hint, selected, onPress, accessibilityLabel }: { label: string; hint?: string; selected: boolean; onPress(): void; accessibilityLabel?: string }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={(state) => [{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }, pressed(state)]}
    >
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: selected ? colors.accent : colors.muted, alignItems: 'center', justifyContent: 'center' }}>
        {selected ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accent }} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <AppText>{label}</AppText>
        {hint ? <AppText variant="small" tone="muted">{hint}</AppText> : null}
      </View>
    </Pressable>
  );
}

export function LinkRow({ icon, label, hint, onPress, role = 'button' }: { icon: IconName; label: string; hint?: string; onPress(): void; role?: 'button' | 'link' }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={(state) => [{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 14 }, pressed(state)]}
    >
      <Icon name={icon} color={colors.accentText} />
      <View style={{ flex: 1 }}>
        <AppText variant="strong">{label}</AppText>
        {hint ? <AppText variant="small" tone="muted">{hint}</AppText> : null}
      </View>
      <Icon name="next" size={18} color={colors.muted} />
    </Pressable>
  );
}

export function Panel({ children, style, tone = 'surface' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'surface' | 'raised' }) {
  const colors = useColors();
  return (
    <View style={[{ backgroundColor: colors[tone], borderRadius: 24, borderBottomLeftRadius: 6, padding: 18, gap: 12 }, style]}>
      {children}
    </View>
  );
}
