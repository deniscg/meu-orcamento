// Teste de lógica: roda `node test.mjs` (compila src/selectors+util via esbuild).
import { build } from 'esbuild';
import { writeFileSync, rmSync } from 'node:fs';

const defines = { 'import.meta.env.PROD': 'true', 'import.meta.env.DEV': 'false', 'import.meta.env.MODE': '"test"' };

const testSrc = `
import { computeMonth, suggestCategory } from './src/selectors';
import { DEFAULT_CATEGORIES } from './src/seed';
import { parseBRDate, parseMoneyToCents, fortnight, addMonths } from './src/util';

const data = {
  settings: { incomeCents: 600000, ceilingCents: 400000, savingsMinCents: 30000, savingsMaxCents: 50000, theme: 'claro' },
  categories: DEFAULT_CATEGORIES,
  transactions: [
    { id: '1', dateISO: '2026-12-05', amountCents: 25000, categoryId: 'mercado', kind: 'consumo', source: 'manual', note: '', createdAt: 0, updatedAt: 0 },
    { id: '2', dateISO: '2026-12-20', amountCents: 9000, categoryId: 'lanches', kind: 'consumo', source: 'manual', note: '', createdAt: 0, updatedAt: 0 },
    { id: '3', dateISO: '2026-12-10', amountCents: 5000, categoryId: 'poupanca', kind: 'poupanca_deposito', source: 'manual', note: '', createdAt: 0, updatedAt: 0 },
    { id: '4', dateISO: '2026-12-08', amountCents: 7000, categoryId: 'poupanca', kind: 'resgate_reserva', source: 'manual', note: '', createdAt: 0, updatedAt: 0 },
  ],
  rules: [], checkpointSeen: {}, rev: 1,
};

const m = computeMonth(data, '2026-12');
const assert = (name, cond) => console.log(cond ? 'PASS' : 'FAIL', name);

assert('gasto de consumo ignora poupança', m.spent === 34000);
assert('resgate registrado (7,00)', m.resgate === 7000);
assert('semaforo vermelho por resgate', m.semaforo === 'vermelho');
assert('planejado 4055,70', m.plannedTotal === 405570);
assert('planOverCeiling 55,70', m.planOverCeiling === 5570);
assert('distancia = renda - consumo', m.distance === 600000 - 34000);
assert('quinzena 1: so mercado', m.qSpent === 25000);

const mercado = m.cats.find((s) => s.cat.id === 'mercado');
assert('mercado gasto 250,00', mercado.spent === 25000);
assert('mercado ~31,3% do limite', mercado.pctOfLimit === 31);

// estourando lanches: 90,00 de 100,00 => 90% => warn
const lanches = m.cats.find((s) => s.cat.id === 'lanches');
assert('lanches em alerta amarelo (>=80%)', lanches.warn && !lanches.over);

const sug = suggestCategory(data, 'Mercado São Luiz', []);
assert('Mercado São Luiz -> mercado', sug.categoryId === 'mercado');
const sug2 = suggestCategory(data, 'Posto Shell', []);
assert('Posto -> gasolina', sug2.categoryId === 'gasolina');
const sug3 = suggestCategory(data, 'Drogaria Pague Menos', ['dipirona']);
assert('Drogaria -> farmacia', sug3.categoryId === 'farmacia');
const sug4 = suggestCategory(data, 'Padaria Estrela', []);
assert('Padaria -> padaria', sug4.categoryId === 'padaria');
const sug5 = suggestCategory(data, 'Açougue Bom Boi', []);
assert('Açougue -> carne', sug5.categoryId === 'carne');
const sug6 = suggestCategory(data, 'Pizzaria Bella', []);
assert('Pizzaria -> lanches', sug6.categoryId === 'lanches');

assert('data BR 15/03/2026', parseBRDate('15/03/2026') === '2026-03-15');
assert('moeda 1.234,56 -> 123456', parseMoneyToCents('1.234,56') === 123456);
assert('moeda 12,34 -> 1234', parseMoneyToCents('12,34') === 1234);
assert('quinzena dia 15 -> 1', fortnight('2026-12-15') === 1);
assert('quinzena dia 16 -> 2', fortnight('2026-12-16') === 2);
assert('addMonths 2026-12 +1 = 2027-01', addMonths('2026-12', 1) === '2027-01');

// ordenacao: estourados primeiro
const data2 = { ...data, transactions: [
  ...data.transactions,
  { id: '5', dateISO: '2026-12-12', amountCents: 99999, categoryId: 'lanches', kind: 'consumo', source: 'manual', note: '', createdAt: 0, updatedAt: 0 },
] };
const m2 = computeMonth(data2, '2026-12');
assert('lanches estourado vem primeiro', m2.cats[0].cat.id === 'lanches');
assert('semaforo vermelho por estouro', m2.semaforo === 'vermelho');
console.log('fim');
`;

writeFileSync('.test-src.ts', testSrc);
const r = await build({
  entryPoints: ['.test-src.ts'], bundle: true, write: false, format: 'esm',
  platform: 'node', define: defines, logLevel: 'silent',
});
writeFileSync('.test-bundle.mjs', r.outputFiles[0].text);
const { execFileSync } = await import('node:child_process');
execFileSync(process.execPath, ['.test-bundle.mjs'], { stdio: 'inherit' });
rmSync('.test-src.ts'); rmSync('.test-bundle.mjs');
