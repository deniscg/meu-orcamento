# 💰 Meu Orçamento — PWA de orçamento pessoal (15/15)

App de uso pessoal, em português (R$), feito para lançar um gasto em **menos de 10 segundos**:
fotografe o cupom, confirme o valor, pronto.

Funciona no celular (uma mão), no computador, offline, e pode ser instalado como aplicativo (PWA).

---

## 📱 O que tem dentro

| Tela | O que faz |
|---|---|
| 🏠 **Início** | Teto do mês (R$ 4.000), saldo do mês e da quinzena, semáforo 🟢🟡🔴, grade de categorias ordenada por criticidade (estouradas primeiro), botão gigante 📷 fixo na base + ✏️ Manual |
| 📷 **Lançar gasto (cupom)** | Abre a câmera/galeria → leitura automática (valor, data, estabelecimento, itens) → tela de confirmação editável → 1 botão Confirmar. Aprende estabelecimento → categoria. Opção ➗ Dividir entre categorias. Se a leitura falhar, abre o formulário manual com a foto anexada |
| ✏️ **Manual** | Teclado numérico grande + grade de categorias com emoji. Também guarda na poupança e registra Resgate da Reserva (vermelho, meta R$ 0) |
| 🗂️ **Categoria** | Toca num cartão → lançamentos do mês, com foto do cupom, edição e exclusão |
| 📅 **Restante do mês** | Teto diário e semanal por categoria para os dias que faltam (ex.: Alimentação R$ 508,85 ÷ 16 dias = R$ 31,80/dia) |
| 🏁 **Checkpoint** | Auditoria automática no dia 15 e no último dia do mês: quanto gastou × deveria, uso do colchão, saldo real, poupança intacta?, recomendação na ordem de corte |
| 🗺️ **Mapa** | Mapa mental radial em tempo real (teto/saldo no centro, ramos: Fixas, Alimentação, Transporte, Opcionais, Imprevistos, Estourados, Regras, Resultado), baixável em PNG |
| 📊 **Relatórios** | Planejado × realizado, quinzena, histórico de 6 meses, fechamento vs. mês anterior, exportar CSV/Excel |
| ⚙️ **Ajustes** | Renda, teto, categorias (criar/editar/arquivar, limites, tipos, divisão quinzena), regras aprendidas, tema claro/escuro, backup, login |

### Trava-gastos (regras automáticas)
- 🟡 Categoria ≥ 80% do limite → alerta amarelo.
- 🔴 Categoria acima de 100% → confirmação extra ("Esta categoria estourou. Lançar mesmo assim?"), **exceto Saúde essencial**.
- ⏳ Gasto acima de R$ 20 em categoria discricionária → "Espere 24 horas antes de comprar?".
- A 2ª quinzena nunca é contada como disponível na 1ª (saldos separados).
- Estouro em Saúde/Animais → sugere cobrir com o 🛡️ Colchão de imprevistos; em discricionárias → sugere cortar outras discricionárias.
- Resgate da poupança → sempre registrado como **Resgate da Reserva**, em destaque vermelho.

### Indicadores no dashboard
- **Distância financeira** = renda − consumo
- **Taxa de consumo** = consumo ÷ renda
- **Acumulação real** = (renda − consumo) ÷ renda
- **Resgate da Reserva** (meta R$ 0) e **depósitos na poupança** (meta R$ 300–500)

---

## 🧮 Dados iniciais

Categorias, limites, tipos e divisão quinzena já vêm carregadas (editáveis em Ajustes):

- Fixas na 1ª quinzena: aluguel, água, luz, internet, aulas, créditos.
- Alimentação doméstica ≈ 650 (1ª) + 600 (2ª); gasolina 150 + 130; farmácia 80 + 70; demais ao meio.
- **Soma dos limites: R$ 4.055,70** — o app **alerta** os R$ 55,70 acima do teto de R$ 4.000 na tela de Ajustes.
- 📌 Lançamentos de exemplo: nenhum (mês começa limpo).

Valores sempre em **centavos (inteiros)** — sem erro de arredondamento.

---

## 📁 Estrutura do projeto

```
├── index.html              página única (PWA)
├── public/                 manifest, service worker, ícones
├── src/
│   ├── main.tsx            entrada
│   ├── App.tsx             navegação e telas
│   ├── types.ts            tipos (valores em centavos)
│   ├── seed.ts             categorias iniciais + regras de estabelecimento
│   ├── store.tsx           banco local (Dexie/IndexedDB) + estado reativo
│   ├── selectors.ts        cálculos do mês (limites, quinzena, semáforo, indicadores)
│   ├── util.ts             moeda, datas, quinzena
│   ├── ocr.ts              chamada da Edge Function de leitura de cupom
│   ├── sync.ts             sincronização Supabase (REST)
│   ├── ui.tsx / styles.css componentes e tema claro/escuro
│   └── views/              Dashboard, PhotoFlow, ManualEntry, CategoryDetail,
│                           RemainingView, Checkpoint, MindMap, Reports, SettingsView
├── supabase/
│   ├── schema.sql          tabela de sincronização (com RLS por usuário)
│   └── functions/ocr/      Edge Function: visão do Claude (chave só no servidor)
├── build.mjs               build de produção (esbuild)
├── dev.mjs                 servidor de desenvolvimento (watch)
├── test.mjs                testes de lógica (node test.mjs)
├── e2e.mjs                 teste de ponta a ponta em navegador simulado (node e2e.mjs)
└── README.md
```

**Stack:** React 18 + TypeScript + esbuild. Estado local em IndexedDB (offline); sincronização opcional via Supabase. Sem framework pesado: build em ~40 ms.

---

## 💻 Rodar no computador (para testar)

1. Instale o Node.js (nodejs.org, versão 18 ou superior).
2. Abra o terminal nesta pasta e rode:
   ```
   npm install
   ```
3. Depois:
   ```
   npm run dev
   ```
   → abre **http://localhost:5188**
4. Versão final (pasta `dist/`):
   ```
   npm run build
   ```

---

## 🚀 Publicar de graça (Vercel + Supabase) — passo a passo

### 1. Enviar o código para o GitHub
1. Crie conta em **github.com** (se não tiver).
2. Botão verde **New repository** → nome `meu-orcamento` → **Create**.
3. No GitHub Desktop (ou no site, "uploading an existing file"), envie **tudo** desta pasta, **menos** `node_modules` e `dist` (já estão no `.gitignore`).

### 2. Publicar na Vercel
1. Crie conta em **vercel.com** com o login do GitHub.
2. **Add New → Project** → escolha `meu-orcamento` → **Import**.
3. Configure:
   - Framework Preset: **Other**
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Em **Environment Variables**, adicione (pega os valores no passo 3 abaixo):
   - `VITE_SUPABASE_URL` = URL do seu projeto Supabase
   - `VITE_SUPABASE_ANON_KEY` = chave "anon public"
5. **Deploy**. Em ~1 minuto você recebe o endereço `https://meu-orcamento.vercel.app`.

### 3. Criar o banco e a leitura de cupom no Supabase
1. Crie conta em **supabase.com** → **New project** (plano grátis, escolha uma senha de banco).
2. Em **Project Settings → API**, copie `Project URL` e a `anon public key` → cole na Vercel (passo 2.4) e faça **Redeploy**.
3. **SQL Editor** → cole todo o conteúdo de `supabase/schema.sql` → **Run** (cria a tabela com segurança por usuário).
4. **Authentication → Providers → Email**: ligado (pode desativar "Confirm email" para simplificar).
5. Instale a CLI do Supabase (supabase.com/docs/guides/cli) e, na pasta do projeto, rode:
   ```
   supabase login
   supabase link --project-ref SEU-REF
   supabase functions deploy ocr --no-verify-jwt
   supabase secrets set ANTHROPIC_API_KEY=sk-ant-SUACHAVE
   ```
   A chave da Anthropic sai de **console.anthropic.com** (tem crédito grátis para começar). Ela fica **só no servidor** — nunca vai para o celular.

### 4. Instalar no celular (PWA)
1. Abra `https://seu-app.vercel.app` no **Chrome** (Android) ou **Safari** (iPhone).
2. Menu do navegador → **Adicionar à tela inicial** (ou "Instalar aplicativo").
3. Pronto: abre em tela cheia, funciona offline, e o botão 📷 abre a câmera.

### 5. Login e sincronização
No app: **Ajustes → Conta e backup** → criar conta com e-mail e senha (com Supabase configurado). A partir daí os dados sincronizam sozinhos entre celular e computador quando online.

---

## 🔌 Sem Supabase

O app funciona 100% local (leitura de cupom vira formulário manual com foto anexada; sem login). Faça backup de tempos em tempos: **Ajustes → Conta e backup → Exportar backup** (arquivo `.json`) e guarde-o (ex.: Google Drive).

---

## ✅ Testes

Duas suítes, todas passando:

```
node test.mjs   # 24 testes de lógica
node e2e.mjs    # 34 verificações de interface (navegador simulado)
```

**test.mjs** (lógica pura): soma planejada R$ 4.055,70, alerta de R$ 55,70 acima do teto, semáforo, quinzenas, resgate da reserva, regras de estabelecimento (Mercado São Luiz → Mercado, Posto → Gasolina, Drogaria → Farmácia, Padaria, Açougue → Carne, Pizzaria → Lanches), ordenação por criticidade, parse de data/moeda pt-BR.

**e2e.mjs** (interface real, via jsdom + IndexedDB emulado): montagem do dashboard, lançamento manual completo (teclado → confirmar → atualização em tempo real do saldo e da categoria), trava-gastos (aviso de 24h com bloqueio e desbloqueio), resgate da reserva com semáforo vermelho, detalhe por categoria, relatórios, mapa mental, ajustes e persistência dos dados ao recarregar o app.

---

## 📝 Decisões e suposições

- **Acumulação real** = (renda − consumo) ÷ renda.
- **Sincronização** usa 1 registro por usuário com o estado completo (simples e robusto para 1 pessoa).
- **Gasolina**: limite 300 com quinzenas 150 + 130 (a planilha original era inconsistente; vale o limite da tabela).
- **Dízimo** é Discricionária (conforme a tabela original), mas o checkpoint nunca o corta.
- Ordem de corte do checkpoint: 1) lanches, 2) compras não essenciais, 3) PIX/utilidades, 4) reduzir alimentação e gasolina com eficiência. **Nunca cortar**: moradia, saúde essencial, aulas de canto e dança, contribuição religiosa mínima.
- Stack: React + TypeScript + esbuild (Vite foi substituído por incompatibilidade no ambiente de build; mesmo resultado, bundle menor).
- Testes de regressão: rode `node test.mjs` e `node e2e.mjs` depois de qualquer mudança (as ferramentas de teste — `jsdom` e `fake-indexeddb` — já estão nas dependências de desenvolvimento).
