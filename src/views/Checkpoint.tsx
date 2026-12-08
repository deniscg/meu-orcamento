import React from 'react';
import { computeMonth } from '../selectors';
import { store } from '../store';
import type { AppData } from '../types';
import { fmt, fortnight, monthLabel, curYM } from '../util';
import { Modal } from '../ui';

// Auditoria quinzenal: abre nos dias 15 e último dia do mês.
export const Checkpoint: React.FC<{ data: AppData; ymStr: string; fk: 1 | 2; onClose: () => void }> = ({ data, ymStr, fk, onClose }) => {
  const m = computeMonth(data, ymStr);
  const qCats = m.cats.filter((s) => s.cat.group !== 'Patrimônio');
  const qSpent = m.txs.filter((t) => t.kind === 'consumo' && fortnight(t.dateISO) === fk).reduce((s, t) => s + t.amountCents, 0);
  const qLimits = qCats.reduce((s, x) => s + (fk === 1 ? x.cat.q1Cents : x.cat.q2Cents), 0);
  const over = qCats.filter((s) => s.qSpent > (fk === 1 ? s.cat.q1Cents : s.cat.q2Cents) && (fk === 1 ? s.cat.q1Cents : s.cat.q2Cents) > 0);
  const colchao = qCats.find((s) => s.cat.id === 'colchao');
  const colchaoUsed = colchao ? Math.min(colchao.spent, colchao.cat.limitCents) : 0;
  const nextQLimit = qCats.reduce((s, x) => s + (fk === 1 ? x.cat.q2Cents : 0), 0);
  const discricionarias = qCats.filter((s) => s.cat.type === 'Discricionária');
  const cut = discricionarias.filter((s) => s.spent > 0).sort((a, b) => b.pctOfLimit - a.pctOfLimit);
  const poupancaIntacta = m.resgate === 0;

  const recomendacoes: string[] = [];
  if (over.some((s) => s.cat.id === 'farmacia' || s.cat.id === 'animais'))
    recomendacoes.push(`Estouro em 💊 Saúde/🐕 Animais: cubra com o 🛡️ Colchão de imprevistos (já usado: ${fmt(colchaoUsed)}).`);
  if (cut.length) recomendacoes.push(`Corte primeiro: ${cut.map((s) => `${s.cat.emoji} ${s.cat.name} (usou ${s.pctOfLimit}%)`).join(', ')}.`);
  const usoColchao = qCats.find((s) => s.cat.id === 'colchao' && s.qSpent > 0);
  if (usoColchao) recomendacoes.push(`O colchão de imprevistos foi usado (${fmt(usoColchao.qSpent)}). Tente repor na ${fk === 1 ? '2ª' : 'próxima'} quinzena.`);
  const alimGas = qCats.filter((s) => ['mercado', 'gasolina'].includes(s.cat.id) && s.pctOfLimit > 85);
  if (alimGas.length) recomendacoes.push(`Reduza com eficiência: ${alimGas.map((s) => s.cat.name).join(' e ')} — liste antes de comprar e abasteça uma vez só.`);
  if (!recomendacoes.length) recomendacoes.push('Nada para cortar. Você está dentro do planejado. 👏');

  return (
    <Modal title={`🏁 Checkpoint — ${fk === 1 ? '1ª' : '2ª'} quinzena de ${monthLabel(ymStr)}`} onClose={onClose} wide>
      <div className="stack">
        <div className={`banner ${qSpent <= qLimits ? 'info' : 'danger'}`}>
          Gasto na quinzena: <b>{fmt(qSpent)}</b> · Planejado: <b>{fmt(qLimits)}</b> {qSpent > qLimits ? `(excedeu ${fmt(qSpent - qLimits)})` : `(sobra ${fmt(qLimits - qSpent)})`}
        </div>

        <table>
          <thead><tr><th>Categoria</th><th className="num">Gastei</th><th className="num">Deveria</th><th>Situação</th></tr></thead>
          <tbody>
            {qCats.map((s) => {
              const lim = fk === 1 ? s.cat.q1Cents : s.cat.q2Cents;
              const qS = m.txs.filter((t) => t.kind === 'consumo' && t.categoryId === s.cat.id && fortnight(t.dateISO) === fk).reduce((a, t) => a + t.amountCents, 0);
              if (lim === 0 && qS === 0) return null;
              return (
                <tr key={s.cat.id}>
                  <td>{s.cat.emoji} {s.cat.name}</td>
                  <td className="num">{fmt(qS)}</td>
                  <td className="num">{fmt(lim)}</td>
                  <td className={qS > lim && lim > 0 ? 't-red' : qS > 0 ? '' : 't-amber'}>{qS > lim && lim > 0 ? '🔴 acima' : '🟢 ok'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="card">
          <b>{fk === 1 ? 'Saldo real para a 2ª quinzena' : 'Fechamento do mês'}</b>
          <div className="big">{fmt(fk === 1 ? m.ceilingLeft : m.ceilingLeft)}</div>
          {fk === 1 && <div className="muted">Limite planejado da 2ª quinzena: {fmt(nextQLimit)} — o que sobrar da 1ª aumenta o disponível.</div>}
          <div style={{ marginTop: 8 }}>
            Poupança intacta? {poupancaIntacta ? '✅ Sim' : `🚨 Não (resgate de ${fmt(m.resgate)})`}
          </div>
        </div>

        <div className="card">
          <b>💡 Recomendação (ordem de corte)</b>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            {recomendacoes.map((r, i) => <li key={i}>{r}</li>)}
          </ol>
          <p className="muted" style={{ marginBottom: 0 }}>Nunca cortar: moradia, saúde essencial, aulas de canto e dança, contribuição religiosa mínima.</p>
        </div>

        <button className="btn" onClick={async () => { await store.markCheckpoint(`${ymStr}-q${fk}`); onClose(); }}>Entendido, fechar</button>
      </div>
    </Modal>
  );
};

export function shouldShowCheckpoint(data: AppData): { ym: string; fk: 1 | 2 } | null {
  const iso = new Date().toISOString().slice(0, 10);
  const d = parseInt(iso.slice(8, 10), 10);
  const last = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const ym = curYM();
  const fk: 1 | 2 = d <= 15 ? 1 : 2;
  const trigger = d === 15 || d === last;
  if (!trigger) return null;
  if (d === last) {
    const fk2: 1 | 2 = 2;
    return data.checkpointSeen[`${ym}-q${fk2}`] ? null : { ym, fk: fk2 };
  }
  return data.checkpointSeen[`${ym}-q${fk}`] ? null : { ym, fk };
}
