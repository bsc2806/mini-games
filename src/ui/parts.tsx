import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C } from './theme.ts';

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'plain';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        kind === 'primary' ? s.primary : s.plain,
        disabled && s.disabled,
        pressed && !disabled && { opacity: 0.8 },
        style,
      ]}
    >
      <Text style={[s.btnText, kind === 'plain' && { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Bar({ ratio, color, height = 6 }: { ratio: number; color: string; height?: number }) {
  return (
    <View style={[s.barTrack, { height }]}>
      <View style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, height, backgroundColor: color, borderRadius: height }} />
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.panel, style]}>{children}</View>;
}

export function Dot({ color, size = 10 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color }} />;
}

const s = StyleSheet.create({
  btn: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: 14, alignItems: 'center' },
  primary: { backgroundColor: C.accent },
  plain: { backgroundColor: C.panelDim },
  disabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  barTrack: { backgroundColor: 'rgba(0,0,0,0.12)', borderRadius: 6, overflow: 'hidden', width: '100%' },
  panel: { backgroundColor: C.panel, borderRadius: 16, padding: 12 },
});
