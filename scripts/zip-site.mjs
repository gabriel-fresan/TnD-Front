// Empacota dist-site/ num .zip padrão (deflate, datas válidas, pastas) para o upload direto no painel do Cloudflare Pages.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';

const root = 'dist-site', entries = [];
const d = new Date(), dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
const walk = (dir) => { for (const f of readdirSync(dir).sort()) { const p = join(dir, f), rel = relative(root, p).split('\\').join('/'); if (statSync(p).isDirectory()) { entries.push({ name: `${rel}/`, dir: true }); walk(p); } else entries.push({ name: rel, data: readFileSync(p) }); } };
walk(root);
const parts = [], central = []; let off = 0;
for (const e of entries) {
  const name = Buffer.from(e.name), raw = e.dir ? Buffer.alloc(0) : e.data, crc = e.dir ? 0 : crc32(raw) >>> 0;
  const comp = e.dir ? raw : deflateRawSync(raw, { level: 9 }), method = e.dir ? 0 : 8;
  const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(method, 8); h.writeUInt16LE(dosTime, 10); h.writeUInt16LE(dosDate, 12);
  h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26);
  const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(0x031e, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(method, 10); c.writeUInt16LE(dosTime, 12); c.writeUInt16LE(dosDate, 14);
  c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(e.dir ? 0x41ed0000 | 0x10 : 0x81a40000, 38); c.writeUInt32LE(off, 42);
  parts.push(h, name, comp); central.push(c, name); off += 30 + name.length + comp.length;
}
const cd = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
writeFileSync('tablesanddices-site.zip', Buffer.concat([...parts, cd, end]));
console.log(`tablesanddices-site.zip: ${entries.filter((e) => !e.dir).length} arquivos`);
