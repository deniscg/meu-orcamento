export const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const fmt = (cents: number) => BRL.format(cents / 100);
export const fmtN = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const ym = (iso: string) => iso.slice(0, 7);
export const curYM = () => todayISO().slice(0, 7);

export const fortnight = (iso: string): 1 | 2 => (parseInt(iso.slice(8, 10), 10) <= 15 ? 1 : 2);

export const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();

export const isLastDayOfMonth = (iso: string) => {
  const d = new Date(iso + 'T12:00:00');
  return d.getDate() === daysInMonth(d.getFullYear(), d.getMonth() + 1);
};

export const daysLeftInMonth = (ymStr: string): number => {
  const [y, m] = ymStr.split('-').map(Number);
  const total = daysInMonth(y, m);
  const now = new Date();
  const cur = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (cur !== ymStr) return total; // mês futuro/passado: mostra o mês inteiro
  return Math.max(total - now.getDate() + 1, 1);
};

export const daysLeftInFornight = (): number => {
  const now = new Date();
  const d = now.getDate();
  return d <= 15 ? 16 - d : daysInMonth(now.getFullYear(), now.getMonth() + 1) - d + 1;
};

export const parseBRDate = (s: string): string | null => {
  const m = s.trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (!m) return null;
  let y = +m[3]; if (y < 100) y += 2000;
  const mo = `${y}-${String(+m[2]).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
  return mo;
};

// Converte "12,34" | "12.34" | "1.234,56" para centavos.
export function parseMoneyToCents(s: string): number {
  if (!s) return 0;
  let t = s.replace(/[^\d,.\-]/g, '');
  const hasComma = t.includes(','), hasDot = t.includes('.');
  if (hasComma && hasDot) t = t.replace(/\./g, '').replace(',', '.');
  else if (hasComma) t = t.replace(',', '.');
  const v = Math.round(parseFloat(t) * 100);
  return isNaN(v) ? 0 : Math.abs(Math.round(v));
}

export const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

export const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

// Dia útil de corte: checkpoint nos dias 15 e último dia do mês.
export const isCheckpointDay = (iso: string) => parseInt(iso.slice(8, 10), 10) === 15 || isLastDayOfMonth(iso);

export function monthLabel(ymStr: string) {
  const [y, m] = ymStr.split('-').map(Number);
  const names = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${names[m - 1]}/${y}`;
}

export function addMonths(ymStr: string, n: number) {
  const [y, m] = ymStr.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
