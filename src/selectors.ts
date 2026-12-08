import type { AppData, Category, Tx } from './types';
import { curYM, fortnight, daysLeftInFornight, daysLeftInMonth, pct } from './util';
import { KEYWORD_RULES } from './seed';

export interface CatStat {
  cat: Category;
  spent: number;          // gasto no mês
  q: 1 | 2;
  qSpent: number;
  qLimit: number;         // limite da quinzena atual
  pctOfLimit: number;     // % do limite mensal
  dailyLeft: number;      // teto diário p/ restante do mês (0 se estourado)
  weeklyLeft: number;
  over: boolean;          // > 100%
  warn: boolean;          // >= 80%
}

export interface MonthStats {
  cats: CatStat[];        // ordenado: estourados > warn > resto, por % desc
  spent: number;          // consumo total do mês
  ceiling: number;
  ceilingLeft: number;
  ceilingPct: number;
  qSpent: number;         // gasto na quinzena atual
  qLimitTotal: number;    // soma dos limites da quinzena
  qLeft: number;
  qDaysLeft: number;
  semaforo: 'verde' | 'amarelo' | 'vermelho';
  resgate: number;        // resgates da reserva no mês
  depositos: number;
  distance: number;       // renda − consumo
  taxaConsumo: number;    // consumo / renda (%)
  acumulacaoReal: number; // (renda − consumo) / renda (%)
  plannedTotal: number;   // soma dos limites (exclui poupança)
  planOverCeiling: number;
  txs: Tx[];
}

const isConsumption = (t: Tx) => t.kind === 'consumo';

export function computeMonth(data: AppData, ymStr: string): MonthStats {
  const cats = data.categories.filter((c) => !c.archived);
  const q: 1 | 2 = ymStr === curYM() ? fortnight(new Date().toISOString().slice(0, 10)) : 1;
  const txs = data.transactions.filter((t) => t.dateISO.startsWith(ymStr) && !t.deleted);

  const stats: CatStat[] = cats.map((cat) => {
    const catTxs = txs.filter((t) => t.categoryId === cat.id && isConsumption(t));
    const spent = catTxs.reduce((s, t) => s + t.amountCents, 0);
    const qSpent = catTxs.filter((t) => fortnight(t.dateISO) === q).reduce((s, t) => s + t.amountCents, 0);
    const qLimit = q === 1 ? cat.q1Cents : cat.q2Cents;
    const days = daysLeftInMonth(ymStr);
    const monthLeft = Math.max(cat.limitCents - spent, 0);
    const p = pct(spent, cat.limitCents);
    return {
      cat, spent, q, qSpent, qLimit,
      pctOfLimit: cat.limitCents > 0 ? p : spent > 0 ? 999 : 0,
      dailyLeft: Math.floor(monthLeft / Math.max(days, 1)),
      weeklyLeft: Math.floor((monthLeft / Math.max(days, 1)) * 7),
      over: cat.limitCents > 0 ? spent > cat.limitCents : spent > 0,
      warn: cat.limitCents > 0 ? p >= 80 : spent > 0,
    };
  });

  const order = { vermelho: 2, amarelo: 1, verde: 0 } as const;
  stats.sort((a, b) => {
    const ra = a.over ? 2 : a.warn ? 1 : 0, rb = b.over ? 2 : b.warn ? 1 : 0;
    if (ra !== rb) return rb - ra;
    return b.pctOfLimit - a.pctOfLimit;
  });

  const spent = txs.filter(isConsumption).reduce((s, t) => s + t.amountCents, 0);
  const resgate = txs.filter((t) => t.kind === 'resgate_reserva').reduce((s, t) => s + t.amountCents, 0);
  const depositos = txs.filter((t) => t.kind === 'poupanca_deposito').reduce((s, t) => s + t.amountCents, 0);
  const ceiling = data.settings.ceilingCents;
  const ceilingLeft = ceiling - spent;
  const anyOver = stats.some((s) => s.over && s.cat.group !== 'Patrimônio');
  const anyWarn = stats.some((s) => s.warn && s.cat.group !== 'Patrimônio');
  const semaforo: MonthStats['semaforo'] =
    anyOver || spent > ceiling || resgate > 0 ? 'vermelho' : anyWarn ? 'amarelo' : 'verde';

  const qSpent = txs.filter((t) => isConsumption(t) && fortnight(t.dateISO) === q).reduce((s, t) => s + t.amountCents, 0);
  const qLimitTotal = stats.reduce((s, x) => s + (x.cat.group === 'Patrimônio' ? 0 : x.qLimit), 0);

  const income = data.settings.incomeCents;
  const plannedTotal = data.categories
    .filter((c) => !c.archived && c.group !== 'Patrimônio')
    .reduce((s, c) => s + c.limitCents, 0);

  return {
    cats: stats, spent, ceiling,
    ceilingLeft, ceilingPct: pct(spent, ceiling),
    qSpent, qLimitTotal, qLeft: qLimitTotal - qSpent, qDaysLeft: daysLeftInFornight(),
    semaforo, resgate, depositos,
    distance: income - spent,
    taxaConsumo: pct(spent, income),
    acumulacaoReal: pct(income - spent, income),
    plannedTotal, planOverCeiling: plannedTotal - ceiling,
    txs,
  };
}

// Sugere categoria a partir de estabelecimento + itens, usando regras aprendidas primeiro.
export function suggestCategory(data: AppData, establishment: string, items: string[]): { categoryId: string; reason: 'aprendida' | 'palavra-chave' | 'padrão' } {
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const hay = norm([establishment, ...items].join(' '));
  const learned = data.rules.find((r) => establishment && norm(establishment).includes(norm(r.establishment)) || norm(r.establishment).includes(norm(establishment)) && establishment);
  if (learned && establishment) {
    const exact = data.rules.find((r) => norm(r.establishment) === norm(establishment));
    if (exact && data.categories.some((c) => c.id === exact.categoryId)) return { categoryId: exact.categoryId, reason: 'aprendida' };
  }
  for (const r of KEYWORD_RULES) {
    if (r.match.some((m) => hay.includes(norm(m)))) {
      if (data.categories.some((c) => c.id === r.categoryId)) return { categoryId: r.categoryId, reason: 'palavra-chave' };
    }
  }
  return { categoryId: 'mercado', reason: 'padrão' };
}
