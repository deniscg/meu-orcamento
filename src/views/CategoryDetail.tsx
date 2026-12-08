import React, { useState } from 'react';
import { store } from '../store';
import { GROUP_COLORS, type AppData, type Tx } from '../types';
import { fmt, fortnight } from '../util';
import { Modal } from '../ui';

// Detalhe de uma categoria: lançamentos do mês, com edição/exclusão e foto.
export const CategoryDetail: React.FC<{ data: AppData; ymStr: string; catId: string; onClose: () => void; onAdd: (catId: string) => void }> = ({ data, ymStr, catId, onClose, onAdd }) => {
  const cat = data.categories.find((c) => c.id === catId);
  const txs = data.transactions
    .filter((t) => !t.deleted && t.categoryId === catId && t.dateISO.startsWith(ymStr))
    .sort((a, b) => (a.dateISO < b.dateISO ? 1 : -1));
  const spent = txs.reduce((s, t) => s + (t.kind === 'consumo' ? t.amountCents : 0), 0);
  const [editing, setEditing] = useState<Tx | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  if (!cat) return null;

  return (
    <Modal title={`${cat.emoji} ${cat.name} — lançamentos`} onClose={onClose} wide>
      <div className="stack">
        <div className="row gap" style={{ justifyContent: 'space-between' }}>
          <div>
            <div className="muted">{cat.sub} · {cat.type}</div>
            <b style={{ fontSize: '1.2rem' }}>{fmt(spent)} <span className="muted">/ {fmt(cat.limitCents)}</span></b>
          </div>
          <button className="btn" onClick={() => onAdd(catId)}>➕ Lançar aqui</button>
        </div>

        <div className="tx-list">
          {txs.length === 0 && <p className="muted">Nenhum lançamento neste mês.</p>}
          {txs.map((t) => {
            const photoUrl = t.photo ? URL.createObjectURL(t.photo) : null;
            return (
            <div key={t.id} className={`tx-item ${t.kind === 'resgate_reserva' ? 'resgate' : ''}`}>
              {photoUrl
                ? <img className="tx-thumb" src={photoUrl} alt="Cupom" onClick={() => setPhoto(photoUrl)} />
                : <div className="tx-thumb center" style={{ fontSize: 20 }}>{t.kind === 'poupanca_deposito' ? '💰' : t.kind === 'resgate_reserva' ? '🚨' : '🧾'}</div>}              <div className="grow">
                <div>{t.dateISO.split('-').reverse().join('/')} · Q{fortnight(t.dateISO)}</div>
                <div className="muted">{t.establishment || t.note || (t.source === 'pix' ? 'PIX' : 'manual')} {t.kind !== 'consumo' && <b>({t.kind === 'resgate_reserva' ? 'Resgate da reserva' : 'Poupança'})</b>}</div>
              </div>
              <div className="amt">{fmt(t.amountCents)}</div>
              <button className="icon-btn" aria-label="Editar" onClick={() => setEditing(t)}>✏️</button>
              <button className="icon-btn" aria-label="Excluir" onClick={() => confirm('Excluir este lançamento?') && store.deleteTx(t.id)}>🗑️</button>
            </div>
            );
          })}
        </div>

        {editing && <EditTx tx={editing} cats={data.categories} onDone={() => setEditing(null)} />}
        {photo && (
          <Modal title="📷 Cupom" onClose={() => setPhoto(null)}>
            <img src={photo} style={{ width: '100%' }} alt="Cupom ampliado" />
          </Modal>
        )}
      </div>
    </Modal>
  );
};

const EditTx: React.FC<{ tx: Tx; cats: AppData['categories']; onDone: () => void }> = ({ tx, cats, onDone }) => {
  const [t, setT] = useState({ ...tx });
  const save = async () => {
    t.amountCents = Math.max(t.amountCents, 0);
    await store.updateTx({ ...tx, dateISO: t.dateISO, amountCents: t.amountCents, categoryId: t.categoryId, establishment: t.establishment, note: t.note });
    onDone();
  };
  return (
    <Modal title="Editar lançamento" onClose={onDone}>
      <div className="stack">
        <div className="field">
          <label>Valor (R$)</label>
          <input inputMode="decimal" value={(t.amountCents / 100).toFixed(2).replace('.', ',')}
            onChange={(e) => { const v = e.target.value.replace(/[^\d,]/g, '').replace(',', '.'); setT({ ...t, amountCents: Math.round(parseFloat(v || '0') * 100) || 0 }); }} />
        </div>
        <div className="field">
          <label>Data</label>
          <input type="date" value={t.dateISO} onChange={(e) => setT({ ...t, dateISO: e.target.value })} />
        </div>
        <div className="field">
          <label>Categoria</label>
          <select value={t.categoryId} onChange={(e) => setT({ ...t, categoryId: e.target.value })}>
            {cats.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Observação</label>
          <input value={t.note} onChange={(e) => setT({ ...t, note: e.target.value })} />
        </div>
        <button className="btn btn-green" onClick={save}>Salvar</button>
      </div>
    </Modal>
  );
};
