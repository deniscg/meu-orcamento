import React, { useMemo } from 'react';
import { computeMonth } from '../selectors';
import { GROUP_COLORS, type AppData } from '../types';
import { addMonths, fmt, monthLabel } from '../util';

export const Reports: React.FC<{ data: AppData; ymStr: string; onPrev: () => void; onNext: () => void }> = ({ data, ymStr, onPrev, onNext }) => {
  const m = useMemo(() => computeMonth(data, ymStr), [data, ymStr]);
  const q = m.cats[0]?.q ?? 1;

  // histórico dos últimos 6 meses
  const hist = useMemo(() => {
    const out: { ym: string; consumo: number; distancia: number; acum: number; resgate: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const y = addMonths(ymStr, -i);
      const mm = computeMonth(data, y);
      out.push({ ym: y, consumo: mm.spent, distancia: mm.distance, acum: mm.acumulacaoReal, resgate: mm.resgate });
    }
    return out;
  }, [data, ymStr]);

  const prev = useMemo(() => computeMonth(data, addMonths(ymStr, -1)), [data, ymStr]);
  const maxVal = Math.max(...m.cats.map((s) => Math.max(s.cat.limitCents, s.spent)), 1);

  const exportCSV = () => {
    const rows = [['Mês', 'Categoria', 'Tipo', 'Planejado', 'Realizado', 'Diferença']];
    m.cats.forEach((s) => rows.push([
      ymStr, s.cat.name, s.cat.type, String(s.cat.limitCents / 100), String(s.spent / 100),
      String((s.cat.limitCents - s.spent) / 100),
    ]));
    const csv = '\ufeff' + rows.map((r) => r.map((c) => `"${c}"`).join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `orcamento-${ymStr}.csv`;
    a.click();
  };

  const diff = (a: number, b: number) => (a - b);

  return (
    <div className="stack">
      <div className="topbar">
        <h1>📊 Relatórios</h1>
        <div className="month-nav">
          <button onClick={onPrev}>◀</button>
          <span className="lbl pill">{monthLabel(ymStr)}</span>
          <button onClick={onNext}>▶</button>
        </div>
      </div>

      <button className="btn btn-ghost" onClick={exportCSV}>⬇️ Exportar Excel/CSV deste mês</button>

      <div className="card">
        <h3>Planejado × realizado ({monthLabel(ymStr)})</h3>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr><th>Categoria</th><th className="num">Planejado</th><th className="num">Realizado</th><th className="num">Diferença</th><th className="num">%</th></tr></thead>
            <tbody>
              {m.cats.filter((s) => s.cat.group !== 'Patrimônio').map((s) => {
                const d = s.cat.limitCents - s.spent;
                return (
                  <tr key={s.cat.id}>
                    <td>{s.cat.emoji} {s.cat.name}</td>
                    <td className="num">{fmt(s.cat.limitCents)}</td>
                    <td className="num">{fmt(s.spent)}</td>
                    <td className={`num ${d < 0 ? 't-red' : ''}`}>{d >= 0 ? '' : '−'}{fmt(Math.abs(d))}</td>
                    <td className="num">{s.cat.limitCents > 0 ? `${s.pctOfLimit}%` : '—'}</td>
                  </tr>
                );
              })}
              <tr style={{ fontWeight: 800 }}>
                <td>Total</td><td className="num">{fmt(m.plannedTotal)}</td>
                <td className="num">{fmt(m.spent)}</td>
                <td className="num">{fmt(m.plannedTotal - m.spent)}</td><td className="num">{m.ceilingPct}% do teto</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Gráfico por categoria (realizado)</h3>
        <svg viewBox="0 0 700 300" style={{ width: '100%' }}>
          {m.cats.filter((s) => s.cat.group !== 'Patrimônio').map((s, i) => {
            const n = Math.max(m.cats.length - 1, 1);
            const slot = 660 / n;
            const h = (Math.max(s.spent, 0) / maxVal) * 240;
            const hl = (s.cat.limitCents / maxVal) * 240;
            const x = 20 + i * slot;
            const w = Math.max(slot - 14, 10);
            return (
              <g key={s.cat.id}>
                <rect x={x} y={295 - hl} width={w} height={3} fill={GROUP_COLORS[s.cat.group]} opacity={0.9} />
                <rect x={x} y={295 - h} width={w} height={h} rx={4} fill={s.over ? '#dc2626' : GROUP_COLORS[s.cat.group]} opacity={s.over ? 1 : 0.75} />
                <text x={x + w / 2} y={299} textAnchor="middle" fontSize={13}>{s.cat.emoji}</text>
              </g>
            );
          })}
        </svg>
        <p className="muted">Linha fina = limite da categoria · barra = gasto · vermelho = estourada</p>
      </div>

      <div className="card">
        <h3>Quinzena {q === 1 ? '1 (dias 1–15)' : '2 (dias 16–fim)'} em {monthLabel(ymStr)}</h3>
        <div className="row gap" style={{ justifyContent: 'space-around', textAlign: 'center' }}>
          <div><div className="muted">Gasto</div><b>{fmt(m.qSpent)}</b></div>
          <div><div className="muted">Limite</div><b>{fmt(m.qLimitTotal)}</b></div>
          <div><div className="muted">Saldo</div><b style={{ color: m.qLeft < 0 ? 'var(--red)' : 'var(--green)' }}>{fmt(m.qLeft)}</b></div>
        </div>
      </div>

      <div className="card">
        <h3>Histórico (6 meses)</h3>
        <table>
          <thead><tr><th>Mês</th><th className="num">Consumo</th><th className="num">Distância fin.</th><th className="num">Acumulação</th><th className="num">Resgates</th></tr></thead>
          <tbody>
            {hist.map((h) => (
              <tr key={h.ym} style={h.ym === ymStr ? { background: 'color-mix(in srgb, var(--accent) 8%, transparent)' } : undefined}>
                <td>{monthLabel(h.ym)}</td>
                <td className="num">{fmt(h.consumo)}</td>
                <td className="num">{fmt(h.distancia)}</td>
                <td className="num">{h.acum}%</td>
                <td className={`num ${h.resgate > 0 ? 't-red' : ''}`}>{fmt(h.resgate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Fechamento × mês anterior</h3>
        <table>
          <tbody>
            <tr><td>Consumo {monthLabel(ymStr)}</td><td className="num">{fmt(m.spent)}</td></tr>
            <tr><td>Consumo {monthLabel(addMonths(ymStr, -1))}</td><td className="num">{fmt(prev.spent)}</td></tr>
            <tr><td><b>Variação</b></td><td className={`num ${diff(m.spent, prev.spent) > 0 ? 't-red' : ''}`}>
              {diff(m.spent, prev.spent) > 0 ? '＋' : '−'}{fmt(Math.abs(diff(m.spent, prev.spent)))}
            </td></tr>
            <tr><td>Distância financeira</td><td className="num">{fmt(m.distance)}</td></tr>
            <tr><td>Resgates da reserva</td><td className={`num ${m.resgate > 0 ? 't-red' : ''}`}>{fmt(m.resgate)}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
