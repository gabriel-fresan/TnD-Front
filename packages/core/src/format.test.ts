import { describe, expect, it } from 'vitest';
import { dayLabel, messagePreview, monthTitle, sameDay, shortWhen, wikiSnippet } from './format';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();

describe('format', () => {
  it('month title has only the first letter capitalized', () => {
    expect(monthTitle(at(2026, 11, 5))).toBe('Novembro de 2026');
  });
  it('day labels for chat separators', () => {
    const now = at(2026, 11, 23, 15);
    expect(dayLabel(at(2026, 11, 23, 1), now)).toBe('Hoje');
    expect(dayLabel(at(2026, 11, 22, 23, 59), now)).toBe('Ontem');
    expect(dayLabel(at(2026, 11, 20), now)).toMatch(/^Sexta-feira, 20 de novembro$/);
    expect(dayLabel(at(2025, 3, 2), now)).toMatch(/2025/);
    expect(sameDay(at(2026, 11, 23, 0), at(2026, 11, 23, 23))).toBe(true);
  });
  it('short times for conversation lists', () => {
    const now = at(2026, 11, 23, 15);
    expect(shortWhen(at(2026, 11, 23, 9, 5), now)).toBe('09:05');
    expect(shortWhen(at(2026, 11, 22), now)).toBe('Ontem');
    expect(shortWhen(at(2026, 10, 1), now)).toBe('01/10');
    expect(shortWhen(at(2025, 10, 1), now)).toBe('01/10/25');
  });
  it('message previews describe attachments', () => {
    const users = [{ id: 'a', name: 'Alice' }, { id: 'me', name: 'Eu' }];
    expect(messagePreview(undefined, users, 'me')).toBe('Sem mensagens');
    expect(messagePreview({ authorId: 'me', text: 'oi\n  tudo bem', attachments: [] }, users, 'me')).toBe('Você: oi tudo bem');
    expect(messagePreview({ authorId: 'a', text: '', attachments: [{ id: '1', name: 'x.png', mime: 'image/png', size: 1 }] }, users, 'me')).toBe('Alice: 📎 Imagem');
    expect(messagePreview({ authorId: 'a', text: ' ', attachments: [{ id: '1', name: 'a', mime: 'x', size: 1 }, { id: '2', name: 'b', mime: 'x', size: 1 }] }, users, 'me')).toBe('Alice: 📎 2 anexos');
  });
  it('wiki snippets drop markdown noise and hashtags', () => {
    expect(wikiSnippet('# Facções\n- A Guilda do Corvo\n- Os Cavaleiros de Prata\n\n#mundo')).toBe('• A Guilda do Corvo • Os Cavaleiros de Prata');
    expect(wikiSnippet('Um reino à **beira** da guerra. Veja [[Facções|as facções]] e [o mapa](http://x).')).toBe('Um reino à beira da guerra. Veja as facções e o mapa.');
    expect(wikiSnippet('Tem #1 pedido e #npc aqui')).toBe('Tem #1 pedido e aqui');
    expect(wikiSnippet('a'.repeat(200), 20)).toHaveLength(20);
  });
});
