import React, { useRef } from 'react';
import { computeMonth } from '../selectors';
import type { AppData } from '../types';
import { fmt, monthLabel } from '../util';

// Mapa mental radial em SVG, com exportação para PNG.
export const MindMap: React.FC<{ data: AppData; ymStr: string }> = ({ data, ymStr }) => {
  const m = computeMonth(data, ymStr);
  const svgRef = useRef<SVGSVGElement>(null);
  const W = 1000, H = 760, cx = W / 2, cy = H / 2;

  interface Branch { title: string; color: string; lines: string[] }
  const fixas = m.cats.filter((s) => s.cat.group === 'Fixas');
  const alim = m.cats.filter((s) => ['mercado', 'hortifruti', 'carne', 'leite', 'padaria', 'lanches'].includes(s.cat.id));
  const transp = m.cats.filter((s) => s.cat.group === 'Transporte');
  const op = m.cats.filter((s) => s.cat.group === 'Opcionais');
  const imp = m.cats.filter((s) => s.cat.group === 'Imprevistos');
  const estour = m.cats.filter((s) => s.over && s.cat.group !== 'Patrimônio');
  const sum = (arr: typeof fixas, field: 'spent' | 'limit') => arr.reduce((s, x) => s + (field === 'spent' ? x.spent : x.cat.limitCents), 0);

  const branches: Branch[] = [
    { title: '🏠 Fixas', color: '#7c3aed', lines: [`gasto ${fmt(sum(fixas, 'spent'))} / ${fmt(sum(fixas, 'limit'))}`, 'quinzena 1'] },
    { title: '🥗 Alimentação', color: '#0d9488', lines: [`gasto ${fmt(sum(alim, 'spent'))} / ${fmt(sum(alim, 'limit'))}`, `resta ${fmt(Math.max(sum(alim, 'limit') - sum(alim, 'spent'), 0))}`] },
    { title: '🚗 Transporte', color: '#2563eb', lines: [`gasto ${fmt(sum(transp, 'spent'))} / ${fmt(sum(transp, 'limit'))}`] },
    { title: '🎈 Opcionais', color: '#f97362', lines: [`gasto ${fmt(sum(op, 'spent'))} / ${fmt(sum(op, 'limit'))}`] },
    { title: '🛡️ Imprevistos', color: '#d97706', lines: [`gasto ${fmt(sum(imp, 'spent'))} / ${fmt(sum(imp, 'limit'))}`, `colchão ${fmt(m.cats.find((s) => s.cat.id === 'colchao')?.spent ?? 0)}`] },
    { title: '🚨 Estourados', color: '#dc2626', lines: estour.length ? estour.slice(0, 4).map((s) => `${s.cat.emoji} ${s.cat.name} ${s.pctOfLimit}%`) : ['nenhum 🎉'] },
    { title: '📏 Regras', color: '#db2777', lines: [`teto ${fmt(m.ceiling)}`, `consumo ${m.ceilingPct}%`, `resgate ${fmt(m.resgate)}`] },
    { title: '🏁 Resultado', color: '#16a34a', lines: [`saldo ${fmt(m.ceilingLeft)}`, `distância ${fmt(m.distance)}`, `acumulação ${m.acumulacaoReal}%`] },
  ];

  const R = 300;
  const positions = branches.map((b, i) => {
    const ang = (i / branches.length) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(ang) * R * 1.35;
    const y = cy + Math.sin(ang) * R * 0.82;
    return { ...b, x: Math.max(120, Math.min(W - 120, x)), y: Math.max(70, Math.min(H - 70, y)), color: b.color };
  });

  const download = () => {
    const svg = svgRef.current!;
    const xml = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg') || '#f5f3ff';
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0, W, H);
      cv.toBlob((b) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b!);
        a.download = `mapa-mental-${ymStr}.png`;
        a.click();
      });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const sema = { verde: '🟢', amarelo: '🟡', vermelho: '🔴' }[m.semaforo];

  return (
    <div className="stack mindmap">
      <div className="topbar">
        <div>
          <h1>🗺️ Mapa mental — {monthLabel(ymStr)}</h1>
          <div className="muted">Atualizado em tempo real</div>
        </div>
        <button className="btn" onClick={download}>⬇️ Baixar PNG</button>
      </div>
      <div className="card" style={{ padding: 8 }}>
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} xmlns="http://www.w3.org/2000/svg">
          <rect width={W} height={H} fill="transparent" />
          {positions.map((p, i) => (
            <g key={i}>
              <path d={`M ${cx} ${cy} L ${p.x} ${p.y}`} stroke={p.color} strokeWidth={4} fill="none" opacity={0.6} />
              <rect x={p.x - 105} y={p.y - 52} width={210} height={104} rx={14} fill={p.color} opacity={0.12} stroke={p.color} strokeWidth={2} />
              <text x={p.x} y={p.y - 28} textAnchor="middle" fontSize={19} fontWeight={800} fill={p.color}>{p.title}</text>
              {p.lines.map((l, j) => (
                <text key={j} x={p.x} y={p.y - 2 + j * 22} textAnchor="middle" fontSize={15} fill="#1f2937" opacity={0.85}>{l}</text>
              ))}
            </g>
          ))}
          <ellipse cx={cx} cy={cy} rx={150} ry={72} fill="#5b21b6" opacity={0.15} stroke="#5b21b6" strokeWidth={3} />
          <text x={cx} y={cy - 26} textAnchor="middle" fontSize={20} fontWeight={800} fill="#5b21b6">{sema} Teto {fmt(m.ceiling)}</text>
          <text x={cx} y={cy + 2} textAnchor="middle" fontSize={17} fontWeight={700}>Saldo {fmt(m.ceilingLeft)}</text>
          <text x={cx} y={cy + 26} textAnchor="middle" fontSize={14} opacity={0.8}>consumo {m.ceilingPct}% · quinzena {m.qLeft >= 0 ? '+' : ''}{fmt(m.qLeft)}</text>
        </svg>
      </div>
    </div>
  );
};
