import { Pressable, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SWATCHES } from '@td/theme';
import { useM3 } from '../theme';

/** Paleta M3 + neutros. `value` vazio = padrão. */
export function ColorSwatches({ label, value, onChange }: { label: string; value?: string; onChange: (v: string | undefined) => void }) {
  const { c, resolve } = useM3();
  const dot = (on: boolean) => ({ width: 30, height: 30, borderRadius: 15, borderWidth: on ? 3 : 1, borderColor: on ? c.primary : c.outlineVariant, alignItems: 'center' as const, justifyContent: 'center' as const });
  return (
    <View style={{ gap: 4 }}>
      <Text variant="labelMedium" style={{ opacity: 0.7 }}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pressable accessibilityLabel={`${label}: padrão`} onPress={() => onChange(undefined)} style={dot(!value)}><Text style={{ fontSize: 12 }}>∅</Text></Pressable>
        {SWATCHES.map((s) => <Pressable key={s.v} accessibilityLabel={`${label}: ${s.label}`} onPress={() => onChange(s.v)} style={[dot(value === s.v), { backgroundColor: s.v === 'transparent' ? undefined : resolve(s.v) }]}>{s.v === 'transparent' && <Text style={{ fontSize: 10 }}>▒</Text>}</Pressable>)}
      </View>
    </View>
  );
}
