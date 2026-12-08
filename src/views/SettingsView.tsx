import React, { useEffect, useState } from 'react';
import { store } from '../store';
import { computeMonth } from '../selectors';
import type { AppData, Category, Settings } from '../types';
import { fmt, uid } from '../util';
import { Modal } from '../ui';
import { login, signup, logout, currentUser, pushState, pullState, isConfigured } from '../sync';

export const SettingsView: React.FC<{ data: AppData; ymStr: string }> = ({ data, ymStr }) => {
  const [tab, setTab] = useState<'geral' | 'categorias' | 'regras' | 'backup'>('geral');
  const [s, setS] = useState<Settings>({ ...data.settings });
  const [editCat, setEditCat] = useState<Category | null>(null);
  const [user, setUser] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState('');
  const m = computeMonth(data, ymStr);

  useEffect(() => { setUser(currentUser()?.email ?? null); }, []);

  const save = () => { store.saveSettings(s); setMsg('✅ Salvo'); setTimeout(() => setMsg(''), 2000); };

  const saveCats = (c: Category) => {
    const cats = data.categories.some((x) => x.id === c.id)
      ? data.categories.map((x) => (x.id === c.id ? c : x))
      : [...data.categories, { ...c, order: data.categories.length }];
    store.saveCategories(cats);
    setEditCat(null);
  };

  const doLogin = async (mode: 'in' | 'up') => {
    try {
      if (mode === 'in') await login(email, pass); else await signup(email, pass);
      setUser(currentUser()?.email ?? null);
      setMsg(mode === 'in' ? '✅ Conectado' : '✅ Conta criada. Confirme o e-mail se pedir e conecte de novo.');
    } catch (e) { setMsg('❌ ' + (e as Error).message); }
  };

  return (
    <div className="stack">
      <div className="topbar"><h1>⚙️ Ajustes</h1></div>
      <div className="row gap wrap">
        {(['geral', 'categorias', 'regras', 'backup'] as const).map((t) => (
          <button key={t} className={`chip ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>
            <span>{{ geral: '🔢', categorias: '🗂️', regras: '🏪', backup: '☁️' }[t]}</span>
            <span>{{ geral: 'Geral', categorias: 'Categorias', regras: 'Estabelecimentos', backup: 'Conta e backup' }[t]}</span>
          </button>
        ))}
      </div>

      {tab === 'geral' && (
        <div className="card stack">
          {m.planOverCeiling > 0 && (
            <div className="banner danger">
              ⚠️ A soma dos limites ({fmt(m.plannedTotal)}) está <b>{fmt(m.planOverCeiling)}</b> acima do teto de {fmt(data.settings.ceilingCents)}.
              Reduza limites na aba Categorias para caber no teto.
            </div>
          )}
          <div className="field">
            <label>Renda mensal (R$)</label>
            <input inputMode="decimal" value={(s.incomeCents / 100).toFixed(2).replace('.', ',')}
              onChange={(e) => setS({ ...s, incomeCents: Math.round(parseFloat(e.target.value.replace(/\./g, '').replace(',', '.')) * 100) || 0 })} />
          </div>
          <div className="field">
            <label>Teto de consumo (R$)</label>
            <input inputMode="decimal" value={(s.ceilingCents / 100).toFixed(2).replace('.', ',')}
              onChange={(e) => setS({ ...s, ceilingCents: Math.round(parseFloat(e.target.value.replace(/\./g, '').replace(',', '.')) * 100) || 0 })} />
          </div>
          <div className="row gap">
            <div className="field" style={{ flex: 1 }}>
              <label>Meta poupança mín. (R$)</label>
              <input inputMode="decimal" value={(s.savingsMinCents / 100).toFixed(2).replace('.', ',')}
                onChange={(e) => setS({ ...s, savingsMinCents: Math.round(parseFloat(e.target.value.replace(',', '.')) * 100) || 0 })} />
            </div>
            <div className="field" style={{ flex: 1 }}>
              <label>Máx. (R$)</label>
              <input inputMode="decimal" value={(s.savingsMaxCents / 100).toFixed(2).replace('.', ',')}
                onChange={(e) => setS({ ...s, savingsMaxCents: Math.round(parseFloat(e.target.value.replace(',', '.')) * 100) || 0 })} />
            </div>
          </div>
          <div className="field">
            <label>Tema</label>
            <select value={s.theme} onChange={(e) => { const theme = e.target.value as Settings['theme']; setS({ ...s, theme }); store.saveSettings({ ...s, theme }); document.documentElement.dataset.theme = theme; }}>
              <option value="claro">Claro</option><option value="escuro">Escuro</option>
            </select>
          </div>
          <button className="btn" onClick={save}>Salvar</button>
          {msg && <div className="banner info">{msg}</div>}
        </div>
      )}

      {tab === 'categorias' && (
        <div className="card stack">
          <button className="btn" onClick={() => setEditCat({ id: uid(), emoji: '🏷️', name: '', sub: '', group: 'Opcionais', type: 'Discricionária', limitCents: 0, q1Cents: 0, q2Cents: 0, archived: false, order: 999 })}>➕ Nova categoria</button>
          <div className="tx-list">
            {data.categories.map((c) => (
              <div key={c.id} className="tx-item" style={{ opacity: c.archived ? 0.5 : 1 }}>
                <div className="grow"><b>{c.emoji} {c.name}</b> <span className="muted">({c.type} · {c.group})</span><div className="muted">limite {fmt(c.limitCents)} · Q1 {fmt(c.q1Cents)} / Q2 {fmt(c.q2Cents)}</div></div>
                <button className="icon-btn" onClick={() => setEditCat(c)}>✏️</button>
                <button className="icon-btn" onClick={() => store.saveCategories(data.categories.map((x) => x.id === c.id ? { ...x, archived: !x.archived } : x))}>{c.archived ? '♻️' : '📦'}</button>
              </div>
            ))}
          </div>
          <p className="muted">📦 = arquivar (some do dashboard, mantém histórico). ♻️ = reativar.</p>
        </div>
      )}

      {tab === 'regras' && (
        <div className="card stack">
          <h3>🏪 Estabelecimento → categoria (aprendidas)</h3>
          {data.rules.length === 0 && <p className="muted">Ainda não há regras. Elas surgem quando você confirma um cupom.</p>}
          <div className="tx-list">
            {data.rules.map((r) => {
              const c = data.categories.find((x) => x.id === r.categoryId);
              return (
                <div key={r.establishment} className="tx-item">
                  <div className="grow"><b>{r.establishment}</b> → {c ? `${c.emoji} ${c.name}` : '?'}</div>
                  <button className="icon-btn" onClick={() => store.removeRule(r.establishment)}>🗑️</button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'backup' && (
        <div className="card stack">
          {isConfigured() ? (
            user ? (
              <>
                <div className="banner info">☁️ Conectado como {user}. Seus dados sincronizam sozinhos quando online.</div>
                <div className="row gap">
                  <button className="btn btn-ghost" onClick={() => pullState().then((ok) => setMsg(ok ? '✅ Puxado do servidor' : 'Local já está atualizado'))}>⬇️ Puxar agora</button>
                  <button className="btn btn-ghost" onClick={() => pushState().then(() => setMsg('✅ Enviado ao servidor'))}>⬆️ Enviar agora</button>
                  <button className="btn btn-ghost" onClick={async () => { await logout(); setUser(null); }}>Sair</button>
                </div>
              </>
            ) : (
              <>
                <div className="field"><label>E-mail</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="field"><label>Senha (mín. 6)</label><input type="password" value={pass} onChange={(e) => setPass(e.target.value)} /></div>
                <div className="row gap">
                  <button className="btn" onClick={() => doLogin('in')}>Entrar</button>
                  <button className="btn btn-ghost" onClick={() => doLogin('up')}>Criar conta</button>
                </div>
              </>
            )
          ) : (
            <div className="banner info">
              Modo local (funciona 100% offline). Para sincronizar entre celulares, configure Supabase (veja o README) — ou use os botões abaixo para exportar/importar um arquivo de backup.
            </div>
          )}
          <div className="row gap" style={{ marginTop: 8 }}>
            <button className="btn btn-ghost" onClick={async () => {
              const json = await store.export();
              const a = document.createElement('a');
              a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
              a.download = `backup-orcamento-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
            }}>📤 Exportar backup</button>
            <label className="btn btn-ghost" style={{ textAlign: 'center' }}>
              📥 Importar backup
              <input type="file" accept="application/json" style={{ display: 'none' }} onChange={async (e) => {
                const f = e.target.files?.[0]; if (!f) return;
                await store.import(await f.text());
                setMsg('✅ Backup restaurado');
              }} />
            </label>
          </div>
          {msg && <div className="banner info">{msg}</div>}
        </div>
      )}

      {editCat && <EditCategory cat={editCat} onSave={saveCats} onCancel={() => setEditCat(null)} />}
    </div>
  );
};

const EditCategory: React.FC<{ cat: Category; onSave: (c: Category) => void; onCancel: () => void }> = ({ cat, onSave, onCancel }) => {
  const [c, setC] = useState({ ...cat });
  const money = (v: number) => (v / 100).toFixed(2).replace('.', ',');
  const setMoney = (k: 'limitCents' | 'q1Cents') => (e: string) => {
    const val = Math.round(parseFloat(e.replace(/[^\d,]/g, '').replace(',', '.') || '0') * 100) || 0;
    setC((p) => ({ ...p, [k]: val, ...(k === 'q1Cents' ? { q2Cents: Math.max(p.limitCents - val, 0) } : {}) }));
  };
  return (
    <Modal title={`${c.emoji} ${c.name || 'Nova categoria'}`} onClose={onCancel}>
      <div className="stack">
        <div className="row gap">
          <div className="field" style={{ maxWidth: 100 }}><label>Emoji</label><input value={c.emoji} onChange={(e) => setC({ ...c, emoji: e.target.value })} /></div>
          <div className="field" style={{ flex: 1 }}><label>Nome</label><input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></div>
        </div>
        <div className="field"><label>Subcategoria</label><input value={c.sub} onChange={(e) => setC({ ...c, sub: e.target.value })} /></div>
        <div className="row gap">
          <div className="field" style={{ flex: 1 }}>
            <label>Grupo</label>
            <select value={c.group} onChange={(e) => setC({ ...c, group: e.target.value as Category['group'] })}>
              {['Fixas', 'Alimentação', 'Transporte', 'Opcionais', 'Imprevistos', 'Patrimônio'].map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div className="field" style={{ flex: 1 }}>
            <label>Tipo</label>
            <select value={c.type} onChange={(e) => setC({ ...c, type: e.target.value as Category['type'] })}>
              {['Inegociável', 'Necessária', 'Discricionária', 'Proteção'].map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div className="field"><label>Limite mensal (R$)</label><input inputMode="decimal" value={money(c.limitCents)} onChange={(e) => setMoney('limitCents')(e.target.value)} /></div>
        <div className="row gap">
          <div className="field" style={{ flex: 1 }}><label>1ª quinzena (R$)</label><input inputMode="decimal" value={money(c.q1Cents)} onChange={(e) => setMoney('q1Cents')(e.target.value)} /></div>
          <div className="field" style={{ flex: 1 }}><label>2ª quinzena (R$)</label><input value={money(c.q2Cents)} readOnly className="muted" /></div>
        </div>
        <div className="row gap">
          <button className="btn btn-green" onClick={() => onSave(c)}>Salvar</button>
          <button className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        </div>
      </div>
    </Modal>
  );
};
