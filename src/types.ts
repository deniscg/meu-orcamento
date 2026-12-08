// Tipos centrais. Valores SEMPRE em centavos (inteiros).

export type CatType = 'Inegociável' | 'Necessária' | 'Discricionária' | 'Proteção';

export type Group =
  | 'Fixas'          // roxo
  | 'Alimentação'    // verde-água
  | 'Transporte'     // azul
  | 'Opcionais'      // coral
  | 'Imprevistos'    // âmbar
  | 'Patrimônio';    // poupança (não é consumo)

export interface Category {
  id: string;
  emoji: string;
  name: string;
  sub: string;          // subcategoria/grupo descritivo
  group: Group;
  type: CatType;
  limitCents: number;   // limite mensal
  q1Cents: number;      // limite 1ª quinzena (dias 1–15)
  q2Cents: number;      // limite 2ª quinzena (dias 16–fim)
  archived: boolean;
  order: number;
}

export interface Tx {
  id: string;
  dateISO: string;      // 'aaaa-mm-dd'
  amountCents: number;  // sempre positivo; natureza definida por kind
  categoryId: string;
  note: string;
  establishment?: string;
  items?: { desc: string; amountCents: number }[];
  photo?: Blob;        // foto do cupom anexada
  source: 'cupom' | 'manual' | 'pix';
  kind: 'consumo' | 'poupanca_deposito' | 'resgate_reserva';
  createdAt: number;
  updatedAt: number;
  synced?: boolean;
  deleted?: boolean;
}

export interface StoreRule {
  establishment: string; // nome normalizado, minúsculo
  categoryId: string;
}

export interface Settings {
  incomeCents: number;
  ceilingCents: number;   // teto de consumo mensal
  savingsMinCents: number;
  savingsMaxCents: number;
  theme: 'claro' | 'escuro';
}

export interface AppData {
  settings: Settings;
  categories: Category[];
  transactions: Tx[];
  rules: StoreRule[];
  checkpointSeen: Record<string, boolean>; // chave 'aaaa-mm-q1|q2'
  rev: number; // revisão incremental p/ sincronização
}

export const GROUP_COLORS: Record<Group, string> = {
  'Fixas': '#7c3aed',
  'Alimentação': '#0d9488',
  'Transporte': '#2563eb',
  'Opcionais': '#f97362',
  'Imprevistos': '#d97706',
  'Patrimônio': '#16a34a',
};
