import React, { useState } from 'react';
import { store } from '../store';
import type { AppData, Tx } from '../types';
import { fmt, todayISO, uid } from '../util';
import { Modal } from '../ui';

export const ManualEntry: React.FC<{ data: AppData; onClose: () => void; onConfirmed: (tx: Tx) => void; presetCategory?: string }> = ({ data, onClose, onConfirmed, presetCategory }) => {
  const [digits, setDigits] = useState('');
  const [cat, setCat] = useState(presetCategory ?? 'mercado');
  const [dateISO, setDateISO] = useState(todayISO());
  const [note, setNote] = useState('');
  const [est, setEst] = useState('');
  const [kind, setKind] = useState<Tx['kind']>('consumo');
  const cats = data.categories.filter((c) => !c.archived && (kind === 'consumo' ? c.group !== 'Patrimônio' : c.group === 'Patrimônio'));

  const cents = parseInt(digits || '0', 10);
  const value = cents; // digits já estão em centavos
  const catObj = data.categories.find((c) => c.id === cat);
  const spent = data.transactions
    .filter((t) => !t.deleted && t.kind === 'consumo' && t.categoryId === cat && t.dateISO.slice(0, 7) === dateISO.slice(0, 7))
    .reduce((s, t) => s + t.amountCents, 0);
  const lim = catObj?.limitCents ?? 0;
  const pctNow = lim > 0 ? Math.round(((spent + (kind === 'consumo' ? value : 0)) / lim) * 100) : 0;
  const [ackOver, setAckOver] = useState(false);
  const [ack24, setAck24] = useState(false);

  const press = (k: string) => {
    if (k === 'del') setDigits((d) => d.slice(0, -1));
    else if (digits.length < 9) setDigits((d) => (d + k).replace(/^0+(?=\d)/, ''));
  };

  const blockedOver = kind === 'consumo' && pctNow > 100 && !ackOver && cat !== 'farmacia';
  const need24 = kind === 'consumo' && catObj?.type === 'Discricionária' && value > 2000 && !ack24;

  const commit = async () => {
    if (value <= 0) return;
    const tx: Tx = {
      id: uid(), dateISO, amountCents: value, categoryId: cat, note,
      establishment: est || undefined, photo: undefined,
      source: note.toLowerCase().includes('pix') || est.toLowerCase().includes('pix') ? 'pix' : 'manual',
      kind, createdAt: Date.now(), updatedAt: Date.now(),
    };
    await store.addTx(tx);
    if (est) await store.learnRule(est, cat);
    onConfirmed(tx);
  };

  return (
    <Modal title="✏️ Lançamento rápido" onClose={onClose}>
      <div className="stack">
        <div className="row gap" style={{ justifyContent: 'center', marginBottom: 4 }}>
          {(['consumo', 'poupanca_deposito', 'resgate_reserva'] as const).map((k) => (
            <button key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => { setKind(k); setCat(k === 'consumo' ? 'mercado' : 'poupanca'); }}>
              <span className="ic">{k === 'consumo' ? '🛍️' : k === 'poupanca_deposito' ? '💰' : '🚨'}</span>
              <span>{k === 'consumo' ? 'Consumo' : k === 'poupanca_deposito' ? 'Guardar na poupança' : 'Resgate da reserva'}</span>
            </button>
          ))}
        </div>

        <div className="value-display">R$ {fmtDigits(digits)}</div>

        <div className="cat-chips">
          {cats.map((c) => (
            <button key={c.id} className={`chip ${cat === c.id ? 'on' : ''}`} onClick={() => setCat(c.id)}>
              <span className="ic">{c.emoji}</span>
              <span>{c.name}</span>
            </button>
          ))}
        </div>

        <div className="row gap wrap">
          <div className="field" style={{ flex: 1 }}>
            <label>Data</label>
            <input type="date" value={dateISO} onChange={(e) => { const v = e.target.value || todayISO(); setDateISO(v); }} />
          </div>
          <div className="field" style={{ flex: 2 }}>
            <label>Estabelecimento/nota (opcional)</label>
            <input value={est} onChange={(e) => setEst(e.target.value)} placeholder="PIX, padaria, posto…" />
          </div>
        </div>

        <div className="numpad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '00', 'del'].map((k) => (
            <button key={k} className={k === 'del' ? 'del' : ''} onClick={() => press(k)} aria-label={k}>
              {k === 'del' ? '⌫' : k}
            </button>
          ))}
        </div>

        {kind === 'resgate_reserva' && (
          <div className="banner danger">🚨 Resgate da Reserva — meta é R$ 0. Use apenas em último caso.</div>
        )}
        {blockedOver && (
          <div className="banner danger">
            🚨 {catObj?.emoji} {catObj?.name} estourou ({pctNow}%). Lançar mesmo assim?
            <button className="btn btn-red" style={{ marginTop: 6 }} onClick={() => setAckOver(true)}>Sim, lançar mesmo assim</button>
          </div>
        )}
        {need24 && (
          <div className="banner warn">
            ⏳ Gasto de {fmt(value)} em categoria discricionária. Esperar 24 horas antes de comprar?
            <div className="row gap" style={{ marginTop: 6 }}>
              <button className="btn btn-ghost" onClick={onClose}>Vou esperar</button>
              <button className="btn" onClick={() => setAck24(true)}>Já comprei, lançar</button>
            </div>
          </div>
        )}
        {kind === 'consumo' && pctNow >= 80 && pctNow <= 100 && (
          <div className="banner warn">🟡 {catObj?.name} vai ficar em {pctNow}% do limite.</div>
        )}

        <button className="btn btn-green" style={{ fontSize: '1.15rem' }} disabled={value <= 0 || blockedOver || need24} onClick={commit}>
          ✔️ Lançar {fmt(value)}
        </button>
      </div>
    </Modal>
  );
};

const fmtDigits = (d: string) => {
  const n = parseInt(d || '0', 10);
  return (n / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
};
