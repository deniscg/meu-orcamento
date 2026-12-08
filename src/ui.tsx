import React from 'react';
import { fmt } from './util';

export const Progress: React.FC<{ value: number; color?: string; danger?: boolean }> = ({ value, color, danger }) => {
  const w = Math.min(value, 100);
  const bg = danger ? 'var(--red)' : value >= 100 ? 'var(--red)' : value >= 80 ? 'var(--amber)' : color ?? 'var(--teal)';
  return (
    <div className="bar" role="progressbar" aria-valuenow={Math.round(value)}>
      <div className="bar-fill" style={{ width: `${w}%`, background: bg }} />
    </div>
  );
};

export const Modal: React.FC<{ title: string; onClose?: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, onClose, children, wide }) => (
  <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
    <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-label={title}>
      <div className="modal-head">
        <h2>{title}</h2>
        {onClose && <button className="icon-btn" onClick={onClose} aria-label="Fechar">✕</button>}
      </div>
      <div className="modal-body">{children}</div>
    </div>
  </div>
);

export const Confirm: React.FC<{ onYes: () => void; onNo: () => void; title: string; message: React.ReactNode; yes?: string; no?: string; danger?: boolean }> = (
  { onYes, onNo, title, message, yes = 'Sim, lançar', no = 'Cancelar', danger }
) => (
  <Modal title={title}>
    <div className="stack">
      <p className="msg">{message}</p>
      <div className="row gap">
        <button className={`btn ${danger ? 'btn-red' : ''}`} onClick={onYes}>{yes}</button>
        <button className="btn btn-ghost" onClick={onNo}>{no}</button>
      </div>
    </div>
  </Modal>
);

export const money = (cents: number) => fmt(cents);

export const Tag: React.FC<{ color: string; children: React.ReactNode }> = ({ color, children }) => (
  <span className="tag" style={{ background: color + '22', color }}>{children}</span>
);
