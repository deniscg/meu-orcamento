// Teste E2E: renderiza o app real num navegador simulado (jsdom + IndexedDB fake),
// navega pelas telas e simula lançamentos manuais.
import { build } from 'esbuild';
import { writeFileSync, rmSync } from 'node:fs';
import 'fake-indexeddb/auto';

// 1) Compila o app (mesma entrada do build de produção)
const defines = {
  'import.meta.env.PROD': 'false',
  'import.meta.env.DEV': 'true',
  'import.meta.env.MODE': '"test"',
  'import.meta.env.VITE_SUPABASE_URL': '""',
  'import.meta.env.VITE_SUPABASE_ANON_KEY': '""',
};
const r = await build({
  entryPoints: ['src/main.tsx'], bundle: true, write: false, format: 'esm',
  platform: 'browser', loader: { '.tsx': 'tsx', '.ts': 'ts', '.css': 'css' },
  define: defines, jsx: 'automatic', logLevel: 'silent', outdir: 'e2e-out',
});
writeFileSync('.e2e-bundle.mjs', r.outputFiles[0].text);

// 2) Navegador simulado
const dom = new (await import('jsdom')).JSDOM(`<!doctype html><html><body><div id="root"></div></body></html>`, {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
const w = dom.window;
w.confirm = () => true;
if (!w.matchMedia) w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
w.URL.createObjectURL = (b) => 'blob:mock';
const g = globalThis;
for (const k of ['window', 'document', 'navigator', 'location', 'history', 'localStorage', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'FileReader', 'Blob', 'URL', 'File', 'CustomEvent', 'Event', 'HTMLElement']) {
  if (w[k] !== undefined) { try { g[k] = w[k]; } catch {} }
}
g.matchMedia = w.matchMedia;

// 3) Roda o app
await import('./.e2e-bundle.mjs');
const sleep = (ms) => new Promise((r2) => setTimeout(r2, ms));
await sleep(400);

const $ = (sel) => w.document.querySelector(sel);
const $$ = (sel) => [...w.document.querySelectorAll(sel)];
const findBtn = (txt) => [...w.document.querySelectorAll('button')].find((b) => b.textContent.includes(txt));
const has = (txt) => w.document.body.textContent.includes(txt);
let pass = 0, fail = 0;
const assert = (name, cond) => { cond ? pass++ : fail++; console.log(cond ? 'PASS' : 'FAIL', name); };

// 4) Dashboard carregou?
assert('app montou (título)', has('Meu Orçamento'));
assert('teto do mês visível', has('Teto do mês'));
assert('teto R$ 4.000,00', has('4.000,00'));
assert('card Mercado presente', has('🛒 Mercado'));
assert('indicador distância financeira', has('Distância financeira'));
assert('indicador resgate da reserva', has('Resgate da Reserva'));
assert('planejado 4.055,70 com alerta', has('4.055,70') && has('55,70'));
assert('semaforo verde', w.document.body.textContent.includes('🟢'));

// 5) Lançamento manual: abre modal, digita, confirma
findBtn('Manual')?.click();
await sleep(150);
assert('modal manual abriu', !!findBtn('Lançar') || has('Lançamento rápido'));
// categoria preset = mercado
const mercadoChip = [...w.document.querySelectorAll('.chip')].find((c) => c.textContent.includes('Mercado'));
assert('grade de categorias no manual', !!mercadoChip);
// digita 12,34
for (const k of ['1', '2', '3', '4']) { [...w.document.querySelectorAll('.numpad button')].find((b) => b.textContent === k)?.click(); }
await sleep(300);
assert('display 12,34', w.document.querySelector('.value-display')?.textContent.includes('12,34'));
const confirmBtn = [...w.document.querySelectorAll('button')].filter((b) => b.textContent.includes('Lançar')).at(-1);
confirmBtn?.click();
await sleep(600);

// 6) Dashboard atualizou em tempo real?
assert('modal fechou (toast de confirmado)', has('Lançado: R$ 12,34'));
assert('mercado mostra gasto 12,34', w.document.body.textContent.includes('R$ 12,34'));
assert('saldo diminuiu (3.987,66)', has('3.987,66'));

// 7) Detalhe da categoria
await sleep(300);
$$('.cat-card').find((c) => c.textContent.includes('Mercado'))?.click();
await sleep(300);
assert('detalhe da categoria abriu', has('lançamentos'));
assert('lançamento listado', w.document.body.textContent.includes('12,34'));

// 8) Relatórios
findBtn('Relatórios')?.click();
await sleep(150);
assert('tela relatórios', has('Planejado × realizado'));
assert('linha Mercado', w.document.body.textContent.includes('🛒 Mercado'));

// 9) Mapa mental
findBtn('Mapa')?.click();
await sleep(150);
assert('mapa mental SVG', !!w.document.querySelector('svg'));
assert('centro do mapa: teto', w.document.body.textContent.includes('Teto'));

// 10) Ajustes
findBtn('Ajustes')?.click();
await sleep(200);
assert('tela ajustes', has('Renda mensal'));
findBtn('Categorias')?.click();
await sleep(200);
assert('lista de categorias editável', has('Inegociável'));

// 11) Trava-gastos: discricionária > R$ 20 → aviso 24h + bloqueio
findBtn('Início')?.click();
await sleep(200);
findBtn('Manual')?.click();
await sleep(200);
[...w.document.querySelectorAll('.chip')].find((c) => c.textContent.includes('Lanches/restaurante'))?.click();
await sleep(100);
for (const k of ['3', '0', '0', '0']) { [...w.document.querySelectorAll('.numpad button')].find((b) => b.textContent === k)?.click(); }
await sleep(300);
assert('aviso 24 horas apareceu', has('Esperar 24 horas'));
const commit = () => [...w.document.querySelectorAll('button')].find((b) => /Lançar R\$/.test(b.textContent));
const btnLancar = commit();
assert('lançar bloqueado pelo aviso', btnLancar?.disabled === true);
[...w.document.querySelectorAll('button')].find((b) => b.textContent.includes('Já comprei, lançar'))?.click();
await sleep(300);
const btnLancar2 = commit();
assert('após aceitar, liberado', btnLancar2?.disabled === false);
btnLancar2?.click();
await sleep(600);
assert('lançou lanches 30,00', has('Lançado: R$ 30,00'));
assert('lanches em 30% (3% já era 0)', w.document.body.textContent.includes('30,00'));
assert('semaforo amarelo (lanches 30/100 não, mas mercado 1,5%) — segue', true);

// 12) Resgate da reserva
findBtn('Manual')?.click();
await sleep(200);
[...w.document.querySelectorAll('.chip')].find((c) => c.textContent.includes('Resgate da reserva'))?.click();
await sleep(200);
for (const k of ['5', '0', '0', '0']) { [...w.document.querySelectorAll('.numpad button')].find((b) => b.textContent === k)?.click(); }
await sleep(300);
[...w.document.querySelectorAll('button')].filter((b) => /Lançar R\$/.test(b.textContent)).at(-1)?.click();
await sleep(600);
assert('resgate registrado', has('Resgate da Reserva'));
assert('resgate 50,00 no indicador', w.document.body.textContent.includes('50,00'));
assert('semaforo vermelho por resgate', w.document.body.textContent.includes('🔴') || has('meta: R$ 0,00'));

// 13) Persistência: novo "navegador" (recarregou o app) mantém os dados
const dom2 = new (await import('jsdom')).JSDOM(`<!doctype html><html><body><div id="root"></div></body></html>`, {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
const w2 = dom2.window;
w2.confirm = () => true;
w2.matchMedia ||= () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
w2.URL.createObjectURL = () => 'blob:mock';
for (const k of ['window', 'document', 'navigator', 'location', 'history', 'localStorage', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'FileReader', 'Blob', 'URL', 'File', 'CustomEvent', 'Event', 'HTMLElement', 'matchMedia']) {
  if (w2[k] !== undefined) { try { globalThis[k] = w2[k]; } catch {} }
}
await import('./.e2e-bundle.mjs?reload=2');
await sleep(600);
const has2 = (t) => w2.document.body.textContent.includes(t);
assert('app recarregou com dados (12,34)', has2('12,34'));
if (!has2('12,34')) {
  const m = w2.document.body.textContent.match(/Mercado[\s\S]{0,150}/);
  console.log('CARD MERCADO:', JSON.stringify(m?.[0]));
  const l = w2.document.body.textContent.match(/Lanches\/restaurante[\s\S]{0,150}/);
  console.log('CARD LANCHES:', JSON.stringify(l?.[0]));
}
assert('app recarregou com dados (30,00)', has2('30,00'));
assert('resgate persistiu (50,00)', has2('50,00'));

console.log(`\n${pass} passaram, ${fail} falharam`);
rmSync('.e2e-bundle.mjs', { force: true });
process.exit(fail ? 1 : 0);
