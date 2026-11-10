import { View } from 'react-native';
import { Text } from 'react-native-paper';
import { Inline, WikiPage, findPageByTitle, parseWiki } from '@td/core';
import { useM3 } from '../../theme';

export function WikiView({ body, pages, onOpen, onCreate }: { body: string; pages: WikiPage[]; onOpen: (id: string) => void; onCreate?: (title: string) => void }) {
  const { c } = useM3();
  const render = (parts: Inline[]) => parts.map((p, i) => {
    switch (p.t) {
      case 'text': return p.v;
      case 'b': return <Text key={i} style={{ fontWeight: 'bold' }}>{p.v}</Text>;
      case 'i': return <Text key={i} style={{ fontStyle: 'italic' }}>{p.v}</Text>;
      case 'code': return <Text key={i} style={{ fontFamily: 'monospace', backgroundColor: c.surfaceContainerHighest }}>{p.v}</Text>;
      case 'tag': return <Text key={i} style={{ color: c.onSecondaryContainer, backgroundColor: c.secondaryContainer }}> #{p.v} </Text>;
      case 'link': {
        const target = findPageByTitle(pages, p.title);
        return <Text key={i} onPress={() => (target ? onOpen(target.id) : onCreate?.(p.title))} style={{ color: target ? c.primary : c.onSurfaceVariant, textDecorationLine: 'underline', textDecorationStyle: target ? 'solid' : 'dashed' }}>{p.label}</Text>;
      }
    }
  });
  return (
    <View style={{ gap: 8 }}>
      {parseWiki(body).map((b, i) => {
        if (b.kind === 'hr') return <View key={i} style={{ height: 1, backgroundColor: c.outlineVariant, marginVertical: 8 }} />;
        if (b.kind === 'h') return <Text key={i} variant={b.level === 1 ? 'titleLarge' : b.level === 2 ? 'titleMedium' : 'titleSmall'} style={{ marginTop: i ? 12 : 0 }}>{render(b.inline)}</Text>;
        if (b.kind === 'quote') return <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: c.primary, paddingLeft: 12 }}><Text variant="bodyLarge" style={{ color: c.onSurfaceVariant }}>{render(b.inline)}</Text></View>;
        if (b.kind === 'li') return <Text key={i} variant="bodyLarge" style={{ paddingLeft: 12 }}>• {render(b.inline)}</Text>;
        return <Text key={i} variant="bodyLarge" style={{ lineHeight: 26 }}>{render(b.inline)}</Text>;
      })}
    </View>
  );
}
