// Build de produção com esbuild (saída em memória; gravação via Node,
// porque o sandbox bloqueia escritas diretas do binário esbuild).
// Uso: node build.mjs  (variáveis VITE_* lidas do ambiente)
import { build } from 'esbuild';
import { cpSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';

const env = process.env;
const defines = {
  'import.meta.env.PROD': 'true',
  'import.meta.env.DEV': 'false',
  'import.meta.env.MODE': '"production"',
  'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(env.VITE_SUPABASE_URL ?? ''),
  'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(env.VITE_SUPABASE_ANON_KEY ?? ''),
};

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });

const result = await build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2020',
  outdir: 'dist',          // usado só p/ nomear; write:false
  outExtension: { '.js': '.js', '.css': '.css' },
  loader: { '.tsx': 'tsx', '.ts': 'ts', '.css': 'css' },
  define: defines,
  jsx: 'automatic',
  write: false,
  logLevel: 'info',
});

for (const f of result.outputFiles) {
  const p = f.path.replace(/\\/g, '/');
  const rel = p.slice(p.lastIndexOf('dist/'));
  writeFileSync(rel, f.text);
  console.log('✔', rel, (f.text.length / 1024).toFixed(0) + ' KB');
}

// index.html apontando para o bundle gerado
const html = readFileSync('index.html', 'utf8')
  .replace('type="module" src="/src/main.tsx"', 'type="module" src="/main.js"')
  .replace('</title>', `</title>\n  <link rel="stylesheet" href="/main.css" />`);
writeFileSync('dist/index.html', html);

// recursos PWA
cpSync('public', 'dist', { recursive: true });
console.log('✔ dist pronto (index.html, main.js, main.css, manifest, sw.js, ícones).');
