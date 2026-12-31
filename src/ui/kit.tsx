import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from './theme';

export function Screen({ children }: PropsWithChildren) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={[s.screen, { paddingTop: top + 20, paddingBottom: bottom + 40 }]}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export const H1 = (p: TextProps) => <Text accessibilityRole="header" {...p} style={[s.h1, p.style]} />;
export const H2 = (p: TextProps) => <Text accessibilityRole="header" {...p} style={[s.h2, p.style]} />;
export const Body = (p: TextProps) => <Text {...p} style={[s.body, p.style]} />;
export const Muted = (p: TextProps) => <Text {...p} style={[s.muted, p.style]} />;

export function Card({ children, accent }: PropsWithChildren<{ accent?: string }>) {
  return <View style={[s.card, accent ? { borderLeftWidth: 5, borderLeftColor: accent } : null]}>{children}</View>;
}

export function Row({ children, between }: PropsWithChildren<{ between?: boolean }>) {
  return <View style={[s.row, between && { justifyContent: 'space-between' }]}>{children}</View>;
}

export function Button({
  label, onPress, kind = 'solid', disabled, a11y,
}: { label: string; onPress: () => void; kind?: 'solid' | 'quiet' | 'danger'; disabled?: boolean; a11y?: string }) {
  const solid = kind === 'solid';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, solid && { backgroundColor: C.blue }, { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}>
      <Text style={[s.buttonText, { color: solid ? '#FFF' : kind === 'danger' ? C.red : C.blue }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, suffix, ...input }: TextInputProps & { label: string; suffix?: ReactNode }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Muted>{label}</Muted>
      <View style={s.field}>
        <TextInput testID={label} accessibilityLabel={label} placeholderTextColor={C.muted} {...input} style={s.input} />
        {suffix ? <Muted>{suffix}</Muted> : null}
      </View>
    </View>
  );
}

export function Choices<T extends string | number>({
  value, options, onChange,
}: { value: T; options: { id: T; label: string; blurb?: string }[]; onChange: (id: T) => void }) {
  return (
    <View style={{ gap: 8 }} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.id)}
            style={[s.choice, on && { borderColor: C.blue, backgroundColor: '#E8EEFB' }]}>
            <Text style={[s.body, { fontWeight: '600' }]}>{o.label}</Text>
            {o.blurb ? <Muted>{o.blurb}</Muted> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Reads what people really type: "62.5", "62,5", " 62 ". Null when it isn't a positive number. */
export function parseNumber(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  return Number(clean);
}

const s = StyleSheet.create({
  screen: { paddingHorizontal: 16, gap: 14, width: '100%', maxWidth: 640, alignSelf: 'center' },
  h1: { fontSize: 32, fontWeight: '800', color: C.ink, letterSpacing: -0.8 },
  h2: { fontSize: 18, fontWeight: '700', color: C.ink },
  body: { fontSize: 16, lineHeight: 22, color: C.ink },
  muted: { fontSize: 14, lineHeight: 20, color: C.muted },
  card: { backgroundColor: C.card, borderRadius: 10, padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  button: { minHeight: 48, minWidth: 48, borderRadius: 8, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700' },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 12, backgroundColor: C.card },
  input: { flex: 1, minWidth: 0, height: 46, fontSize: 17, color: C.ink },
  choice: { borderWidth: 1.5, borderColor: C.line, borderRadius: 8, padding: 12, backgroundColor: C.card },
});
