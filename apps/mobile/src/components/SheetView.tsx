import type React from 'react';
import { useRef, useState } from 'react';
import { IconButton, Text, TextInput as PaperInput } from 'react-native-paper';
import { ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { FieldValue, SheetTemplate, customFields, normTemplate, withComputed } from '@td/core';
import { BentoCanvas } from './Bento';
import { useM3 } from '../theme';
import { WikiDialog } from './WikiDialog';

/**
 * A folha tem tamanho fixo e é só escalada para a largura da tela. No celular isso fica pequeno, então dá para ampliar:
 * pinça (ou − / +) e rolar para os lados; ⤢ volta a ajustar à largura.
 */
function Zoomable({ children }: { children: React.ReactNode }) {
  const { c } = useM3();
  const [zoom, setZoom] = useState(1); const [w, setW] = useState(0); const base = useRef(1);
  const clamp = (z: number) => Math.min(4, Math.max(1, z));
  const pinch = Gesture.Pinch().runOnJS(true).onStart(() => { base.current = zoom; }).onUpdate((e) => setZoom(clamp(base.current * e.scale)));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {/* zoom acima da folha (antes flutuava por cima dos campos do canto) */}
      <View style={{ alignSelf: 'flex-end', marginBottom: 6, flexDirection: 'row', alignItems: 'center', borderRadius: 20, backgroundColor: c.surfaceContainerHigh }}>
        <IconButton icon="minus" size={16} accessibilityLabel="diminuir zoom da ficha" disabled={zoom <= 1} onPress={() => setZoom((z) => clamp(z / 1.4))} style={{ margin: 0 }} />
        <Text variant="labelSmall" style={{ minWidth: 34, textAlign: 'center' }}>{Math.round(zoom * 100)}%</Text>
        <IconButton icon="plus" size={16} accessibilityLabel="ampliar a ficha" disabled={zoom >= 4} onPress={() => setZoom((z) => clamp(z * 1.4))} style={{ margin: 0 }} />
        <IconButton icon="fit-to-screen-outline" size={16} accessibilityLabel="ajustar à largura" disabled={zoom === 1} onPress={() => setZoom(1)} style={{ margin: 0 }} />
      </View>
      <GestureDetector gesture={pinch}>
        <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={zoom > 1.05}>
          <View style={{ width: w ? w * zoom : '100%' }}>{children}</View>
        </ScrollView>
      </GestureDetector>
    </View>
  );
}

export function SheetView({ template, values, onChange, readOnly, texts, onText, canEditLocked }: { template: SheetTemplate; values: Record<string, FieldValue>; onChange?: (k: string, v: FieldValue) => void; readOnly?: boolean; texts?: Record<string, string>; onText?: (id: string, t: string) => void; canEditLocked?: boolean }) {
  const [wiki, setWiki] = useState<string | null>(null);
  template = normTemplate(template);          // fichas antigas (grade) viram px
  if (template.custom) {
    // HTML/CSS livres só são desenhados na web; aqui mostramos os campos da ficha em lista
    const fields = customFields(template.custom.html);
    return (
      <View style={{ gap: 10 }}>
        <Text variant="bodySmall" style={{ opacity: 0.7 }}>Esta ficha usa HTML e CSS livres; o layout completo aparece na versão web. Os campos continuam editáveis aqui.</Text>
        {fields.map((f) => f.type === 'checkbox'
          ? <Text key={f.key} onPress={() => !readOnly && onChange?.(f.key, !values[f.key])}>{values[f.key] ? '☑' : '☐'} {f.label}</Text>
          : f.type === 'image' ? null
          : <PaperInput key={f.key} mode="outlined" dense label={f.label} editable={!readOnly} multiline={f.type === 'longtext'} keyboardType={f.type === 'number' ? 'numeric' : 'default'} value={values[f.key] === undefined ? '' : String(values[f.key])} onChangeText={(x) => onChange?.(f.key, f.type === 'number' ? (x === '' ? '' : Number(x) || 0) : x)} />)}
      </View>
    );
  }
  return (<><Zoomable><BentoCanvas items={template.blocks} sheetStyle={template.style} values={withComputed(template, values) as Record<string, FieldValue>} onValue={onChange} readOnly={readOnly} onHelp={setWiki} texts={texts} onText={onText} canEditLocked={canEditLocked} /></Zoomable><WikiDialog pageId={wiki} onClose={() => setWiki(null)} /></>);
}
