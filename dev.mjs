// Servidor de desenvolvimento: esbuild em modo watch + servidor estático.
// Uso: node dev.mjs   → http://localhost:5188
import { context } from 'esbuild';
import http from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { extname, join } from 'node:path';

const OUT = 'www';
const PORT = 5188;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const defines = {
  'import.meta.env.PROD': 'false',
  'import.meta.env.DEV': 'true',
  'import.meta.env.MODE': '"development"',
  'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(process.env.VITE_SUPABASE_URL ?? ''),
  'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(process.env.VITE_SUPABASE_ANON_KEY ?? ''),
};

// plugin que grava a saída via Node (o binário esbuild não pode gravar aqui)
const writer = {
  name: 'node-writer',
  setup(b) {
    b.onEnd((result) => {
      for (const f of result.outputFiles) {
        const p = f.path.replace(/\\/g, '/');
        const rel = p.slice(p.lastIndexOf('www/'));
        writeFileSync(rel, f.text);
      }
      console.log(new Date().toLocaleTimeString(), 'rebuild ✔');
    });
  },
};

const cfg = {
  entryPoints: ['src/main.tsx'], bundle: true, format: 'esm',
  outdir: OUT, loader: { '.tsx': 'tsx', '.ts': 'ts', '.css': 'css' },
  define: defines, jsx: 'automatic', write: false, logLevel: 'silent',
  plugins: [writer],
};

const watchCtx = await context(cfg);
await watchCtx.watch();

const html = readFileSync('index.html', 'utf8')
  .replace('type="module" src="/src/main.tsx"', 'type="module" src="/main.js"')
  .replace('</title>', `</title>\n  <link rel="stylesheet" href="/main.css" />`);
writeFileSync(`${OUT}/index.html`, html);
cpSync('public', OUT, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
http.createServer((req, res) => {
  let path = req.url.split('?')[0];
  if (path === '/') path = '/index.html';
  try {
    const body = readFileSync(join(OUT, path));
    res.writeHead(200, { 'Content-Type': MIME[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('404');
  }
}).listen(PORT, () => console.log(`Dev: http://localhost:${PORT}`));
