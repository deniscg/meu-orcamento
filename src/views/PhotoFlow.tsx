import React, { useState } from 'react';
import { readReceipt, ocrConfigured, type OcrResult } from '../ocr';
import { suggestCategory } from '../selectors';
import { store } from '../store';
import type { AppData, Tx } from '../types';
import { fmt, parseBRDate, todayISO, uid } from '../util';
import { Modal } from '../ui';

interface Draft {
  totalCents: number;
  dateISO: string;
  establishment: string;
  categoryId: string;
  items: { desc: string; amountCents: number }[];
  source: 'cupom' | 'manual' | 'pix';
  kind: Tx['kind'];
}

export const PhotoFlow: React.FC<{
  file: File;
  dataUrl: string;
  data: AppData;
  onClose: () => void;
  onConfirmed: (tx: Tx) => void;
}> = ({ file, dataUrl, data, onClose, onConfirmed }) => {
  const [ocr, setOcr] = useState<OcrResult | null>(null);
  const [failed, setFailed] = useState(!ocrConfigured());
  const [loading, setLoading] = useState(ocrConfigured());
  const [split, setSplit] = useState(false);

  const first = () => {
    const est = ocr?.establishment ?? '';
    const sug = suggestCategory(data, est, (ocr?.items ?? []).map((i) => i.desc));
    return {
      totalCents: ocr?.totalCents ?? 0,
      dateISO: (ocr?.dateISO && parseBRDate(ocr.dateISO)) || (ocr?.dateISO && /^\d{4}-\d{2}-\d{2}$/.test(ocr.dateISO) ? ocr.dateISO : null) || todayISO(),
      establishment: est,
      categoryId: sug.categoryId,
      items: ocr?.items ?? [],
      source: 'cupom' as const,
      kind: 'consumo' as const,
    };
  };
  const [draft, setDraft] = useState<Draft>(() => ({
    totalCents: 0, dateISO: todayISO(), establishment: '', categoryId: 'mercado',
    items: [], source: 'cupom', kind: 'consumo',
  }));
  const [inited, setInited] = useState(false);

  React.useEffect(() => {
    if (!ocrConfigured()) return;
    readReceipt(dataUrl)
      .then((r) => { setOcr(r); setLoading(false); })
      .catch(() => { setFailed(true); setLoading(false); });
  }, [dataUrl]);

  React.useEffect(() => {
    if (ocr && !inited) { setDraft(first()); setInited(true); }
  }, [ocr, inited]);

  const cats = data.categories.filter((c) => !c.archived);
  const catById = (id: string) => cats.find((c) => c.id === id);
  const spentOnCat = (id: string) =>
    data.transactions.filter((t) => !t.deleted && t.kind === 'consumo' && t.categoryId === id && t.dateISO.slice(0, 7) === draft.dateISO.slice(0, 7)).reduce((s, t) => s + t.amountCents, 0);
  const pctOf = (id: string) => {
    const c = catById(id);
    return c && c.limitCents > 0 ? Math.round(((spentOnCat(id) + (split ? 0 : draft.totalCents)) / c.limitCents) * 100) : 0;
  };
  const target = catById(draft.categoryId);

  const commit = async () => {
    const tx: Tx = {
      id: uid(), dateISO: draft.dateISO, amountCents: draft.totalCents,
      categoryId: draft.categoryId, note: '', establishment: draft.establishment,
      items: draft.items, photo: file, source: draft.source, kind: draft.kind,
      createdAt: Date.now(), updatedAt: Date.now(),
    };
    if (draft.establishment) await store.learnRule(draft.establishment, draft.categoryId);
    await store.addTx(tx);
    onConfirmed(tx);
  };

  return (
    <Modal title={loading ? '📷 Lendo cupom…' : failed ? '✏️ Lançar manualmente' : 'Confirmar gasto'} onClose={onClose}>
      {loading && <div className="center stack" style={{ padding: 30 }}>
        <div style={{ fontSize: 48 }}>🔍</div>
        <p>Enviando a foto para leitura…</p>
        <img src={dataUrl} alt="Cupom" style={{ maxWidth: 180, borderRadius: 12 }} />
      </div>}

      {!loading && (
        <div className="stack">
          <img src={dataUrl} alt="Foto do cupom" style={{ maxHeight: 160, objectFit: 'contain', borderRadius: 12, background: 'var(--bg)' }} />

          {!failed && ocr && (
            <div className="field">
              <label>Valor total (R$)</label>
              <input
                inputMode="decimal"
                value={(draft.totalCents / 100).toFixed(2).replace('.', ',')}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d,]/g, '').replace(',', '.');
                  setDraft({ ...draft, totalCents: Math.round(parseFloat(v || '0') * 100) || 0 });
                }}
              />
            </div>
          )}
          {failed && (
            <div className="banner warn">Não consegui ler o cupom. Preencha abaixo — a foto continua anexada.</div>
          )}
          {failed && (
            <div className="field">
              <label>Valor (R$)</label>
              <input
                inputMode="decimal" autoFocus
                value={(draft.totalCents / 100).toFixed(2).replace('.', ',')}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d,]/g, '').replace(',', '.');
                  setDraft({ ...draft, totalCents: Math.round(parseFloat(v || '0') * 100) || 0, source: 'manual' });
                }}
              />
            </div>
          )}

          <div className="field">
            <label>Data</label>
            <input type="date" value={draft.dateISO} onChange={(e) => setDraft({ ...draft, dateISO: e.target.value || todayISO() })} />
          </div>

          <div className="field">
            <label>Estabelecimento</label>
            <input value={draft.establishment} placeholder="Ex.: Mercado São Luiz" onChange={(e) => setDraft({ ...draft, establishment: e.target.value })} />
          </div>

          <div className="field">
            <label>Categoria</label>
            <select value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
            </select>
          </div>

          {target && pctOf(target.id) >= 100 && target.id !== 'farmacia' && (
            <div className="banner danger">🚨 {target.emoji} {target.name} estourou ({pctOf(target.id)}%). Lançar mesmo assim?</div>
          )}
          {target && pctOf(target.id) >= 80 && pctOf(target.id) < 100 && (
            <div className="banner warn">🟡 {target.name} em {pctOf(target.id)}% do limite.</div>
          )}
          {target?.type === 'Discricionária' && draft.totalCents > 2000 && (
            <div className="banner warn">⏳ Gasto de {fmt(draft.totalCents)} em categoria discricionária. Esperar 24h antes de comprar?</div>
          )}

          {!split && (
            <button className="btn btn-ghost" onClick={() => setSplit(true)}>➗ Dividir entre categorias</button>
          )}

          {split ? (
            <SplitEditor draft={draft} cats={cats.map((c) => ({ id: c.id, label: `${c.emoji} ${c.name}` }))}
              onDone={async (rows) => {
                for (const r of rows) {
                  await store.addTx({
                    dateISO: draft.dateISO, amountCents: r.cents, categoryId: r.categoryId,
                    note: 'Divisão de cupom', establishment: draft.establishment, items: [],
                    photo: undefined, source: 'cupom', kind: 'consumo',
                  });
                }
                if (draft.establishment) await store.learnRule(draft.establishment, rows[0].categoryId);
                onConfirmed({ id: 'split', dateISO: draft.dateISO, amountCents: draft.totalCents, categoryId: rows[0].categoryId, note: '', source: 'cupom', kind: 'consumo', createdAt: Date.now(), updatedAt: Date.now() } as Tx);
              }} />
          ) : (
            <button className="btn btn-green" style={{ fontSize: '1.1rem' }} disabled={draft.totalCents <= 0} onClick={commit}>
              ✔️ Confirmar {draft.totalCents > 0 ? fmt(draft.totalCents) : ''}
            </button>
          )}
        </div>
      )}
    </Modal>
  );
};

// Editor de divisão: distribui o valor total entre categorias.
const SplitEditor: React.FC<{
  draft: Draft; cats: { id: string; label: string }[];
  onDone: (rows: { categoryId: string; cents: number }[]) => void;
}> = ({ draft, cats, onDone }) => {
  const [rows, setRows] = useState<{ categoryId: string; cents: number }[]>([]);
  const assigned = rows.reduce((s, r) => s + r.cents, 0);
  const rest = draft.totalCents - assigned;

  return (
    <div className="stack">
      <div className="row gap" style={{ justifyContent: 'space-between' }}>
        <b>Total: {fmt(draft.totalCents)}</b>
        <span className={rest === 0 ? '' : 't-red'}>Falta: {fmt(rest)}</span>
      </div>
      {rows.map((r, i) => (
        <div className="row gap" key={i}>
          <select value={r.categoryId} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, categoryId: e.target.value } : x))}>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <input style={{ width: 110, minHeight: 48 }} inputMode="decimal"
            value={(r.cents / 100).toFixed(2).replace('.', ',')}
            onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, cents: Math.round(parseFloat((e.target.value || '0').replace(',', '.')) * 100) || 0 } : x))} />
          <button className="icon-btn" onClick={() => setRows(rows.filter((_, j) => j !== i))}>🗑️</button>
        </div>
      ))}
      <button className="btn btn-ghost" onClick={() => setRows([...rows, { categoryId: 'mercado', cents: Math.max(rest, 0) }])}>➕ Linha</button>
      <button className="btn btn-green" disabled={rest !== 0 || rows.length === 0}
        onClick={() => onDone(rows)}>✔️ Confirmar divisão</button>
    </div>
  );
};
