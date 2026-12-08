-- ============================================================
-- Meu Orçamento — esquema Supabase (rode no SQL Editor do Supabase)
-- ============================================================

-- Tabela única de estado do app (1 registro por usuário).
-- O app guarda tudo localmente (IndexedDB) e sincroniza este "blob".
create table if not exists public.app_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_state enable row level security;

-- Cada usuário só vê e escreve o próprio registro.
drop policy if exists "own state select" on public.app_state;
create policy "own state select" on public.app_state
  for select using (auth.uid() = user_id);

drop policy if exists "own state upsert" on public.app_state;
create policy "own state upsert" on public.app_state
  for insert with check (auth.uid() = user_id);

drop policy if exists "own state update" on public.app_state;
create policy "own state update" on public.app_state
  for update using (auth.uid() = user_id);

-- Autenticação por e-mail/senha: habilite em
-- Authentication → Providers → Email (deixe "Confirm email" ligado ou desligado, como preferir).
