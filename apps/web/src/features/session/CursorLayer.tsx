import { useEffect, useRef, useState } from 'react';
import { RemoteCursor, easeCursors, useApp, userName } from '@td/core';

/** Cor estável por pessoa. */
const hue = (id: string) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h} 62% 44%)`; };

/** Cursores dos outros no mapa: ponteiro arredondado com o nome numa pílula, deslizando suavemente entre as posições recebidas. */
export function CursorLayer({ cursors, k }: { cursors: Record<string, RemoteCursor>; k: number }) {
  const users = useApp((s) => s.users);
  const [shown, setShown] = useState<Record<string, { x: number; y: number }>>({});
  const target = useRef(cursors), cur = useRef(shown), raf = useRef(0);
  target.current = cursors;
  useEffect(() => {
    const tick = () => {
      const { next, moving } = easeCursors(cur.current, target.current);
      cur.current = next; setShown(next);
      raf.current = moving ? requestAnimationFrame(tick) : 0;
    };
    if (!raf.current) raf.current = requestAnimationFrame(tick);
  }, [cursors]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return <>
    {Object.keys(cursors).map((uid) => {
      const p = shown[uid] ?? cursors[uid], name = userName(users, uid), col = hue(uid), w = Math.max(28, name.length * 6.6 + 16);
      return (
        <g key={uid} transform={`translate(${p.x},${p.y}) scale(${1 / k})`} pointerEvents="none" aria-hidden="true" style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.35))' }}>
          <path d="M1 1 L1 17 Q1 19 2.7 17.9 L6.4 15.1 L9.4 21.3 Q10 22.4 11.1 21.9 L12.4 21.3 Q13.5 20.8 13 19.7 L10.2 13.9 L14.8 13.6 Q16.8 13.4 15.5 11.9 Z" fill={col} stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="15" y="17" rx="9" ry="9" width={w} height="18" fill={col} stroke="#fff" strokeWidth="1.2" />
          <text x={15 + w / 2} y="29.6" fontSize="11" fontWeight="600" fill="#fff" textAnchor="middle" style={{ fontFamily: 'inherit' }}>{name}</text>
        </g>
      );
    })}
  </>;
}
