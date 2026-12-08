// Edge Function Supabase: lê cupom fiscal com a visão do Claude (Anthropic).
// A chave da API fica em segredo do projeto — NUNCA no front-end.
//
// Implantação (na pasta do projeto):
//   supabase functions deploy ocr --no-verify-jwt
//   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return new Response('método não suportado', { status: 405, headers: CORS });

  const auth = req.headers.get('Authorization') ?? '';
  if (!auth) return new Response('não autenticado', { status: 401, headers: CORS });

  const { image } = await req.json();
  if (!image) return new Response('campo "image" obrigatório', { status: 400, headers: CORS });

  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return new Response('ANTHROPIC_API_KEY não configurada', { status: 500, headers: CORS });

  const prompt = `Você lê cupons fiscais brasileiros (NF-e/sat). Responda APENAS com JSON válido, sem texto extra:
{
  "total_cents": número inteiro em centavos (ex.: 1234.56 -> 123456),
  "date": "aaaa-mm-dd" ou "dd/mm/aaaa" (data da compra),
  "establishment": "nome do estabelecimento",
  "items": [{ "desc": "descrição do item", "amount_cents": inteiro em centavos }]
}
Extraia o VALOR TOTAL pago, a data, o estabelecimento e os itens. Se não achar um campo, use null (items: []).`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType(image), data: b64(image) } },
            { type: 'text', text: prompt },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    return new Response(`erro da API de visão (${res.status})`, { status: 502, headers: CORS });
  }
  const j = await res.json();
  let text: string = j.content?.[0]?.text ?? '';
  text = text.replace(/```json|```/g, '').trim();
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch {
    return new Response('resposta não pôde ser interpretada', { status: 422, headers: CORS });
  }
  return new Response(JSON.stringify(parsed), {
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
});

// Aceita dataURL ("data:image/jpeg;base64,...") ou base64 puro.
function b64(image: string): string {
  const i = image.indexOf('base64,');
  return i >= 0 ? image.slice(i + 7) : image;
}
function mediaType(image: string): string {
  if (image.includes('image/png')) return 'image/png';
  if (image.includes('image/webp')) return 'image/webp';
  if (image.includes('image/gif')) return 'image/gif';
  return 'image/jpeg';
}
