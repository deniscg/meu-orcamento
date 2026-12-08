// Sincronização opcional via Supabase (REST direto, sem SDK): 1 registro "blob" por usuário.
// Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY e use login por e-mail/senha.
import { store } from './store';
import type { AppData } from './types';

const URL_ = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '');
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export const isConfigured = () => Boolean(URL_ && KEY);

interface Session { id: string; email: string; token: string }
let session: Session | null = null;

function headers(extra: Record<string, string> = {}) {
  return { apikey: KEY, Authorization: `Bearer ${session?.token ?? KEY}`, ...extra };
}

export async function login(email: string, password: string) {
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description ?? j.msg ?? 'Falha no login');
  session = { id: j.user.id, email: j.user.email, token: j.access_token };
  localStorage.setItem('orc_session', JSON.stringify(session));
}

export async function signup(email: string, password: string) {
  const r = await fetch(`${URL_}/auth/v1/signup`, {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description ?? j.msg ?? 'Falha ao criar conta');
  if (j.access_token) { session = { id: j.user?.id, email: j.user?.email ?? email, token: j.access_token }; localStorage.setItem('orc_session', JSON.stringify(session)); }
}

export async function logout() {
  session = null;
  localStorage.removeItem('orc_session');
}

export function currentUser(): Session | null {
  if (!session) {
    const s = localStorage.getItem('orc_session');
    if (s) session = JSON.parse(s);
  }
  return session;
}

// Envia o estado local (upsert). Fotos são enviadas como base64 dentro do blob.
export async function pushState() {
  const u = currentUser();
  if (!isConfigured() || !u) return;
  const json = await store.export();
  const r = await fetch(`${URL_}/rest/v1/app_state?on_conflict=user_id`, {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' }),
    body: JSON.stringify({ user_id: u.id, data: json, updated_at: new Date().toISOString() }),
  });
  if (!r.ok) throw new Error('Falha ao sincronizar (push)');
}

// Puxa o estado remoto se for mais novo (rev maior). Retorna true se aplicou.
export async function pullState(): Promise<boolean> {
  const u = currentUser();
  if (!isConfigured() || !u) return false;
  const r = await fetch(`${URL_}/rest/v1/app_state?select=data&user_id=eq.${encodeURIComponent(u.id)}`, { headers: headers() });
  if (!r.ok) return false;
  const rows = await r.json();
  if (!rows?.length) return false;
  try {
    const remote = JSON.parse(rows[0].data) as AppData;
    if ((remote.rev ?? 0) > store.data.rev) {
      await store.import(rows[0].data);
      return true;
    }
  } catch { return false; }
  return false;
}

// Sincroniza ao voltar online e a cada minuto.
export function autoSync() {
  const tick = async () => {
    if (navigator.onLine && currentUser()) {
      try { await pullState(); await pushState(); } catch { /* tenta de novo depois */ }
    }
  };
  window.addEventListener('online', tick);
  setInterval(tick, 60_000);
}
