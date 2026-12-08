import React from 'react';
import { computeMonth } from '../selectors';
import { GROUP_COLORS, type AppData } from '../types';
import { fmt, daysLeftInMonth, monthLabel } from '../util';
import { Modal, Progress } from '../ui';

export const RemainingView: React.FC<{ data: AppData; ymStr: string; onClose: () => void }> = ({ data, ymStr, onClose }) => {
  const m = computeMonth(data, ymStr);
  const days = daysLeftInMonth(ymStr);
  const weeks = Math.max(Math.ceil(days / 7), 1);
  const ceilingLeft = Math.max(m.ceilingLeft, 0);

  return (
    <Modal title={`📅 Restante do mês — ${monthLabel(ymStr)}`} onClose={onClose} wide>
      <div className="stack">
        <div className="card">
          <b>Teto do mês que resta: {fmt(m.ceilingLeft)}</b>
          <div className="muted">{days} dias restantes · {fmt(Math.floor(ceilingLeft / days))}/dia · {fmt(Math.floor(ceilingLeft / weeks))}/semana</div>
          <Progress value={m.ceilingPct} color="var(--accent)" />
        </div>
        <table>
          <thead>
            <tr><th>Categoria</th><th className="num">Restante</th><th className="num">Por dia</th><th className="num">Por semana</th></tr>
          </thead>
          <tbody>
            {m.cats.filter((s) => s.cat.group !== 'Patrimônio').map((s) => {
              const left = Math.max(s.cat.limitCents - s.spent, 0);
              return (
                <tr key={s.cat.id} style={{ ['--c' as string]: GROUP_COLORS[s.cat.group] }}>
                  <td>{s.cat.emoji} {s.cat.name}</td>
                  <td className="num" style={{ color: left === 0 ? 'var(--red)' : 'inherit' }}>{fmt(left)}</td>
                  <td className="num">{left > 0 ? fmt(Math.floor(left / days)) : '—'}</td>
                  <td className="num">{left > 0 ? fmt(Math.floor(left / weeks)) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="muted">Ex.: Alimentação restante ÷ dias restantes = teto diário. Se gastar só isso por dia, o mês fecha dentro do limite.</p>
      </div>
    </Modal>
  );
};
