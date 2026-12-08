import React from 'react';
import { GROUP_COLORS, type AppData } from '../types';
import { computeMonth } from '../selectors';
import { fmt, pct, monthLabel, addMonths, curYM } from '../util';
import { Progress, Tag } from '../ui';

interface Props {
  data: AppData;
  ymStr: string;
  onPrevMonth: () => void; onNextMonth: () => void;
  onOpenCat: (id: string) => void;
  onOpenRemaining: () => void;
}

const SEMAFORO = { verde: '🟢', amarelo: '🟡', vermelho: '🔴' } as const;
const SEMA_MSG = {
  verde: 'Tudo sob controle',
  amarelo: 'Atenção: uma ou mais categorias passaram de 80%',
  vermelho: 'Atenção: categoria estourada, risco no teto ou resgate da reserva',
} as const;

export const Dashboard: React.FC<Props> = ({ data, ymStr, onPrevMonth, onNextMonth, onOpenCat, onOpenRemaining }) => {
  const m = computeMonth(data, ymStr);
  const isCur = ymStr === curYM();
  const alerts = m.cats.filter((s) => s.over && s.cat.group !== 'Patrimônio');
  const warns = m.cats.filter((s) => s.warn && !s.over && s.cat.group !== 'Patrimônio');

  return (
    <div className="stack">
      <div className="topbar">
        <div>
          <div className="brand">💰 Meu Orçamento</div>
          <div className="muted">Orçamento 15/15 · Distância financeira</div>
        </div>
        <div className="month-nav">
          <button onClick={onPrevMonth} aria-label="Mês anterior">◀</button>
          <span className="lbl pill">{monthLabel(ymStr)}</span>
          <button onClick={onNextMonth} aria-label="Próximo mês">▶</button>
        </div>
      </div>

      {/* Teto do mês */}
      <div className="card hero">
        <div className="top">
          <div>
            <div className="muted">Teto do mês {isCur ? '(atual)' : ''}</div>
            <div className="big">{fmt(m.spent)} <span className="muted" style={{ fontSize: '.9rem' }}>/ {fmt(m.ceiling)}</span></div>
          </div>
          <div className={`pill ${m.semaforo === 'vermelho' ? 'red' : m.semaforo === 'amarelo' ? 'amber' : 'green'}`}>
            {SEMAFORO[m.semaforo]} {m.ceilingPct}%
          </div>
        </div>
        <Progress value={m.ceilingPct} color="var(--accent)" />
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <b style={{ color: m.ceilingLeft < 0 ? 'var(--red)' : 'inherit' }}>
            Saldo disponível: {fmt(m.ceilingLeft)}
          </b>
          <span className="muted">{SEMA_MSG[m.semaforo]}</span>
        </div>
        <div className="subbars">
          <div>
            <div className="muted">Quinzena atual ({m.cats[0]?.q === 2 ? '2ª' : '1ª'})</div>
            <b style={{ color: m.qLeft < 0 ? 'var(--red)' : 'inherit' }}>Saldo: {fmt(m.qLeft)}</b>
            <div className="muted">de {fmt(m.qLimitTotal)} · gasto {fmt(m.qSpent)}</div>
          </div>
          <div>
            <div className="muted">Distância financeira</div>
            <b style={{ color: m.distance < 0 ? 'var(--red)' : 'var(--green)' }}>{fmt(m.distance)}</b>
            <div className="muted">renda {fmt(data.settings.incomeCents)} − consumo {fmt(m.spent)}</div>
          </div>
        </div>
        <button className="btn btn-ghost" onClick={onOpenRemaining}>📅 Ver teto diário p/ restante do mês</button>
      </div>

      {(m.spent > m.ceiling || m.resgate > 0) && (
        <div className="banner danger">
          {m.spent > m.ceiling && <>🚨 Consumo de {fmt(m.spent)} passou do teto de {fmt(m.ceiling)}.</>}
          {m.resgate > 0 && <>🚨 Resgate da reserva: {fmt(m.resgate)} (meta R$ 0).</>}
        </div>
      )}
      {alerts.length > 0 && (
        <div className="banner danger">
          🔴 Estouradas: {alerts.map((s) => `${s.cat.emoji} ${s.cat.name}`).join(', ')}
          {(alerts.some((s) => s.cat.id === 'farmacia' || s.cat.id === 'animais')) && (
            <span className="muted">Sugestão: cubra Saúde/Animais com o 🛡️ Colchão de imprevistos.</span>
          )}
          {alerts.some((s) => s.cat.type === 'Discricionária') && (
            <span className="muted">Sugestão: corte outras discricionárias (🍕 lanches, 👕 compras, 🧺 utilidades).</span>
          )}
        </div>
      )}
      {warns.length > 0 && (
        <div className="banner warn">
          🟡 Acima de 80%: {warns.map((s) => `${s.cat.emoji} ${s.cat.name}`).join(', ')}
        </div>
      )}

      {/* Grade de categorias */}
      <div className="cat-grid">
        {m.cats.filter((s) => s.cat.group !== 'Patrimônio').map((s) => (
          <button key={s.cat.id} className="cat-card" style={{ ['--c' as string]: GROUP_COLORS[s.cat.group] }} onClick={() => onOpenCat(s.cat.id)}>
            <div className="head">
              <span>{s.cat.emoji} {s.cat.name}</span>
              <span className="pct" style={{ color: s.over ? 'var(--red)' : s.warn ? 'var(--amber)' : 'inherit' }}>
                {s.cat.limitCents > 0 ? `${s.pctOfLimit}%` : '—'}
              </span>
            </div>
            <div className="limit">{fmt(s.spent)} / {fmt(s.cat.limitCents)}</div>
            <Progress value={s.pctOfLimit} color={GROUP_COLORS[s.cat.group]} danger={s.over} />
            <div className="muted">
              {s.cat.type}
              {s.qLimit > 0 && <> · quinzena: {fmt(s.qSpent)}/{fmt(s.qLimit)}</>}
              {isCur && !s.over && s.dailyLeft > 0 && <> · ~{fmt(s.dailyLeft)}/dia</>}
            </div>
          </button>
        ))}
      </div>

      {/* Indicadores */}
      <div className="kpi-grid">
        <div className="kpi" style={{ ['--c' as string]: 'var(--green)' }}>
          <div className="muted">Distância financeira</div>
          <div className="v" style={{ color: m.distance >= 0 ? 'var(--green)' : 'var(--red)' }}>{fmt(m.distance)}</div>
          <div className="muted">renda − consumo</div>
        </div>
        <div className="kpi" style={{ ['--c' as string]: 'var(--blue)' }}>
          <div className="muted">Taxa de consumo</div>
          <div className="v">{m.taxaConsumo}%</div>
          <div className="muted">consumo ÷ renda</div>
        </div>
        <div className="kpi" style={{ ['--c' as string]: 'var(--teal)' }}>
          <div className="muted">Acumulação real</div>
          <div className="v">{m.acumulacaoReal}%</div>
          <div className="muted">o que sobrou da renda</div>
        </div>
        <div className={`kpi ${m.resgate > 0 ? 'danger' : ''}`} style={{ ['--c' as string]: 'var(--red)' }}>
          <div className="muted">Resgate da Reserva</div>
          <div className="v">{fmt(m.resgate)}</div>
          <div className="muted">meta: R$ 0,00</div>
        </div>
        <div className="kpi" style={{ ['--c' as string]: 'var(--purple)' }}>
          <div className="muted">Poupança (depósitos)</div>
          <div className="v">{fmt(m.depositos)}</div>
          <div className="muted">meta {fmt(data.settings.savingsMinCents)}–{fmt(data.settings.savingsMaxCents)}</div>
        </div>
      </div>

      <div className="card">
        <div className="muted">Planejado × teto</div>
        <b style={{ color: m.planOverCeiling > 0 ? 'var(--red)' : 'var(--green)' }}>
          {fmt(m.plannedTotal)} {m.planOverCeiling > 0 ? `(+${fmt(m.planOverCeiling)} acima do teto)` : 'dentro do teto'}
        </b>
        {m.planOverCeiling > 0 && <div className="banner warn" style={{ marginTop: 8 }}>⚠️ A soma dos limites ({fmt(m.plannedTotal)}) está {fmt(m.planOverCeiling)} acima do teto de {fmt(data.settings.ceilingCents)}. Reduza limites em Ajustes.</div>}
        <div style={{ marginTop: 6 }}>
          <Tag color={GROUP_COLORS['Fixas']}>Fixas</Tag>{' '}
          <Tag color={GROUP_COLORS['Alimentação']}>Alimentação</Tag>{' '}
          <Tag color={GROUP_COLORS['Transporte']}>Transporte</Tag>{' '}
          <Tag color={GROUP_COLORS['Opcionais']}>Opcionais</Tag>{' '}
          <Tag color={GROUP_COLORS['Imprevistos']}>Imprevistos</Tag>
        </div>
      </div>
    </div>
  );
};
