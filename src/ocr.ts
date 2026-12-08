// Leitura do cupom via Edge Function (chave da API de visão fica só no servidor).
const FN = `${(import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '')}/functions/v1/ocr`;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export const ocrConfigured = () => Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

export interface OcrResult {
  totalCents: number | null;
  dateISO: string | null;
  establishment: string | null;
  items: { desc: string; amountCents: number }[];
  raw?: string;
}

export async function readReceipt(dataUrl: string): Promise<OcrResult> {
  const res = await fetch(FN, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${KEY}`,
      apikey: KEY,
    },
    body: JSON.stringify({ image: dataUrl }),
  });
  if (!res.ok) throw new Error(`OCR falhou (${res.status})`);
  const j = await res.json();
  return {
    totalCents: typeof j.total_cents === 'number' ? j.total_cents : null,
    dateISO: j.date ?? null,
    establishment: j.establishment ?? null,
    items: Array.isArray(j.items)
      ? j.items.map((i: { desc?: string; amount_cents?: number }) => ({ desc: i.desc ?? '', amountCents: i.amount_cents ?? 0 }))
      : [],
  };
}
