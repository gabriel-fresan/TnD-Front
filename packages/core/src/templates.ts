import type { SheetItem, SheetTemplate } from './types';

/**
 * Modelo de ficha no estilo da ficha ilustrada de D&D 5e: uma página de 1000×1414 com a arte no centro (retrato), os seis atributos em
 * molduras redondas ao redor dela, perícias e salvaguardas à esquerda, ataques, pontos de vida e características embaixo.
 * Cada atributo tem o modificador calculado (fórmula); perícias e salvaguardas somam a proficiência quando marcadas.
 * A arte (pergaminho, molduras, retrato) entra como imagem de fundo da folha e dos itens — aqui só há cores e bordas.
 */
export function dndSheet(): SheetTemplate {
  let n = 0; const items: SheetItem[] = [];
  const GOLD = '#a67c2e', INK = '#2b1d0e', PAPER = '#fff6dc', SAND = '#e8d5a2';
  const base = (x: number, y: number, w: number, h: number, extra: object = {}) => ({ id: `d${++n}`, x, y, w, h, floating: true, ...extra });
  const text = (t: string, x: number, y: number, w: number, h: number, size = 12, extra: Record<string, unknown> = {}) => {
    const { z, ...st } = extra as { z?: number };
    items.push({ ...base(x, y, w, h, z !== undefined ? { z } : {}), kind: 'text', text: t, style: { font: 'serif', fontSize: size, color: INK, weight: 700, upper: true, spacing: 0.5, align: 'center', valign: 'center', ...st } } as SheetItem);
  };
  const frame = (x: number, y: number, w: number, h: number, round = false, extra: object = {}, z?: number) =>
    items.push({ ...base(x, y, w, h, z !== undefined ? { z } : {}), kind: 'shape', shape: round ? 'ellipse' : 'rect', style: { bg: PAPER, border: 3, borderColor: GOLD, radius: round ? undefined : 14, shadow: 1, ...extra } } as SheetItem);
  const field = (key: string, label: string, x: number, y: number, w: number, h: number, extra: object = {}, style: object = {}, z?: number) =>
    items.push({ ...base(x, y, w, h, z !== undefined ? { z } : {}), kind: 'field', key, label, type: 'number', style: { bg: 'transparent', font: 'serif', color: INK, ...style }, ...extra } as SheetItem);
  const big = (key: string, label: string, x: number, y: number, w: number, h: number, extra: object = {}, size = 34, z?: number) =>
    field(key, label, x, y, w, h, extra, { labelPos: 'hidden', align: 'center', valign: 'center', fontSize: size, weight: 700 }, z);
  const check = (key: string, label: string, x: number, y: number, s: number, variant: 'circle' | 'dot' = 'circle') =>
    items.push({ ...base(x, y, s, s), kind: 'field', key, label, type: 'checkbox', variant, style: { labelPos: 'hidden', bg: 'transparent', color: INK } } as SheetItem);
  const longText = (key: string, label: string, x: number, y: number, w: number, h: number) =>
    items.push({ ...base(x, y, w, h), kind: 'field', key, label, type: 'longtext', style: { bg: PAPER, font: 'serif', color: INK, border: 3, borderColor: GOLD, radius: 14 } } as SheetItem);

  // borda da página
  items.push({ ...base(0, 0, 1000, 1414, { z: -1 }), kind: 'shape', shape: 'rect', style: { bg: 'transparent', border: 6, borderColor: GOLD, radius: 10 } } as SheetItem);

  // ── Cabeçalho: nome (banner) e dados do personagem ──
  field('nome', 'Nome do personagem', 36, 30, 330, 76, { type: 'text' }, { font: 'serif', fontSize: 30, weight: 700, bg: PAPER, border: 3, borderColor: GOLD, radius: 12, shadow: 1 });
  const info: [string, string][] = [['classe_nivel', 'Classe e nível'], ['antecedente', 'Antecedente'], ['jogador', 'Jogador'], ['raca', 'Raça'], ['alinhamento', 'Alinhamento'], ['xp', 'Pontos de experiência']];
  info.forEach(([k, l], i) => field(k, l, 390 + (i % 3) * 190, 32 + Math.floor(i / 3) * 40, 182, 34, { type: 'text' }, { labelPos: 'bottom', fontSize: 14, bg: PAPER, border: 1, borderColor: GOLD, radius: 8 }));

  // ── Esquerda: inspiração, proficiência, salvaguardas e perícias ──
  frame(36, 130, 190, 52, false, { radius: 26 }); text('Inspiração', 48, 140, 100, 32, 12, { align: 'left' }); check('inspiracao', 'Inspiração', 176, 144, 24);
  frame(36, 192, 190, 52, false, { radius: 26 }); text('Proficiência', 48, 202, 100, 32, 12, { align: 'left' }); big('bonus_prof', 'Bônus de proficiência', 158, 200, 58, 36, { default: 2, format: 'signed' }, 22);

  const attrs: [string, string][] = [['for', 'Força'], ['des', 'Destreza'], ['con', 'Constituição'], ['int', 'Inteligência'], ['sab', 'Sabedoria'], ['car', 'Carisma']];
  frame(36, 256, 290, 168, false); text('Salvaguardas', 44, 260, 274, 22, 13);
  attrs.forEach(([k, l], i) => {
    const col = i % 2, row = Math.floor(i / 2), x = 48 + col * 140, y = 288 + row * 40;
    check(`ts_${k}_p`, `Proficiente em ${l}`, x, y + 6, 16);
    big(`ts_${k}`, `Salvaguarda ${l}`, x + 20, y, 34, 28, { formula: `mod_${k} + (ts_${k}_p ? bonus_prof : 0)`, format: 'signed' }, 15);
    text(l, x + 56, y, 78, 28, 11, { align: 'left', upper: undefined, weight: 400 });
  });
  const skills: [string, string, string][] = [['acrobacia', 'Acrobacia', 'des'], ['adestrar', 'Adestrar Animais', 'sab'], ['arcanismo', 'Arcanismo', 'int'], ['atletismo', 'Atletismo', 'for'], ['atuacao', 'Atuação', 'car'], ['enganacao', 'Enganação', 'car'],
    ['furtividade', 'Furtividade', 'des'], ['historia', 'História', 'int'], ['intimidacao', 'Intimidação', 'car'], ['intuicao', 'Intuição', 'sab'], ['investigacao', 'Investigação', 'int'], ['medicina', 'Medicina', 'sab'],
    ['natureza', 'Natureza', 'int'], ['percepcao', 'Percepção', 'sab'], ['persuasao', 'Persuasão', 'car'], ['prestidigitacao', 'Prestidigitação', 'des'], ['religiao', 'Religião', 'int'], ['sobrevivencia', 'Sobrevivência', 'sab']];
  frame(36, 436, 290, 520, false); text('Perícias', 44, 440, 274, 22, 13);
  skills.forEach(([k, l, a], i) => {
    const y = 468 + i * 27;
    check(`pe_${k}_p`, `Proficiente em ${l}`, 48, y + 5, 16);
    big(`pe_${k}`, l, 70, y, 38, 26, { formula: `mod_${a} + (pe_${k}_p ? bonus_prof : 0)`, format: 'signed' }, 14);
    text(`${l} (${a.charAt(0).toUpperCase()}${a.slice(1)})`, 112, y, 208, 26, 12, { align: 'left', upper: undefined, weight: 400, spacing: 0 });
  });

  // ── Centro: retrato (atrás) e atributos em moldura redonda por cima ──
  items.push({ ...base(350, 130, 400, 730, { z: 0 }), kind: 'field', key: 'retrato', label: 'Retrato', type: 'image', style: { bg: 'transparent', radius: 20, border: 3, borderColor: GOLD } } as SheetItem);
  const pos: [number, number][] = [[372, 150], [500, 120], [628, 150], [800, 290], [800, 460], [800, 630]];   // arco ao redor do retrato
  attrs.forEach(([k, l], i) => {
    const [x, y] = pos[i], S = 110;
    frame(x, y, S, S, true, { shadow: 2 }, 5);
    big(k, l, x + 12, y + 20, S - 24, 54, { default: 10 }, 36, 6);
    text(l, x + 4, y + 74, S - 8, 22, 10, { z: 7 });
    frame(x + S - 30, y - 6, 42, 42, true, { bg: SAND, border: 2 }, 8); big(`mod_${k}`, `Mod. ${l}`, x + S - 30, y - 6, 42, 42, { formula: `floor((${k} - 10) / 2)`, format: 'signed' }, 16, 9);
  });

  // ── Direita (topo): CA, iniciativa, deslocamento, percepção passiva ──
  frame(800, 130, 160, 110, false, { radius: 55 }); big('ca', 'Classe de armadura', 820, 138, 120, 58, { default: 10 }, 38); text('Classe de armadura', 806, 204, 148, 28, 10);
  const mini: [string, string, string, object, number][] = [['iniciativa', 'Iniciativa', 'Iniciativa', { formula: 'mod_des', format: 'signed' }, 350], ['deslocamento', 'Deslocamento', 'Deslocamento (m)', { default: 9 }, 487], ['percepcao_passiva', 'Percepção passiva', 'Percepção passiva', { formula: '10 + pe_percepcao' }, 624]];
  mini.forEach(([k, l, t, ex, x]) => { frame(x, 874, 126, 70, false); big(k, l, x + 6, 882, 54, 54, ex, 26); text(t, x + 62, 884, 60, 50, 10); });

  // ── Embaixo: ataques, PV e morte, características, equipamento ──
  items.push({ ...base(36, 972, 300, 250), kind: 'table', key: 'ataques', label: 'Ataques e conjuração', rows: 5, columns: [{ key: 'nome', label: 'Nome', type: 'text', w: 3 }, { key: 'bonus', label: 'Bônus', type: 'text', w: 1 }, { key: 'dano', label: 'Dano / tipo', type: 'text', w: 2 }], style: { bg: PAPER, font: 'serif', color: INK, border: 3, borderColor: GOLD, radius: 14 } } as SheetItem);
  longText('equipamento', 'Equipamento', 36, 1234, 300, 150);

  frame(350, 972, 400, 160, false); text('Pontos de vida', 360, 978, 380, 20, 12);
  big('pv_max', 'PV máximos', 362, 1002, 110, 56, { default: 10 }, 28); big('pv_atual', 'PV atuais', 488, 1000, 130, 60, { default: 10 }, 38); big('pv_temp', 'PV temporários', 634, 1002, 104, 56, {}, 28);
  text('Máximo', 362, 1060, 110, 16, 10); text('Atuais', 488, 1062, 130, 16, 10); text('Temporários', 634, 1060, 104, 16, 10);
  text('Dados de vida', 362, 1084, 120, 18, 10, { align: 'left' }); field('dados_vida', 'Dados de vida', 362, 1102, 120, 24, { type: 'text' }, { labelPos: 'hidden', align: 'center', fontSize: 15, border: 1, borderColor: GOLD, radius: 6, bg: PAPER });
  text('Testes contra a morte', 500, 1084, 240, 18, 10);
  text('Sucessos', 520, 1106, 70, 14, 9, { align: 'left', upper: undefined }); text('Falhas', 520, 1124, 70, 14, 9, { align: 'left', upper: undefined });
  for (let i = 0; i < 3; i++) { check(`morte_ok_${i + 1}`, `Sucesso ${i + 1}`, 600 + i * 26, 1104, 18); check(`morte_falha_${i + 1}`, `Falha ${i + 1}`, 600 + i * 26, 1122, 18, 'dot'); }

  longText('tracos', 'Características e traços', 350, 1146, 400, 238);
  longText('proficiencias', 'Outras proficiências e idiomas', 764, 972, 200, 412);
  items.push({ ...base(764, 470, 196, 90), kind: 'text', text: 'Aqui entram as moedas, o tesouro e as anotações da campanha.', style: { font: 'serif', fontSize: 11, color: INK, align: 'center', valign: 'center' } } as SheetItem);

  return {
    style: { page: { w: 1000, h: 1414 }, background: '#f1e6c8' },
    css: `/* CSS desta ficha — mire .td-item, .td-field, .td-shape, .td-table, uma classe ou #i-<id> de um item */\n.td-field .td-label { font-family: Georgia, serif; letter-spacing: .04em; }`,
    blocks: items,
  };
}
