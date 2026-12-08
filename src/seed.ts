import type { Category } from './types';

// Constrói a lista com divisão de quinzena (q1 + q2 = limite).
function cat(
  id: string, emoji: string, name: string, sub: string, group: Category['group'],
  type: Category['type'], limitCents: number, q1Cents: number
): Category {
  return { id, emoji, name, sub, group, type, limitCents, q1Cents, q2Cents: limitCents - q1Cents, archived: false, order: 0 };
}

export const DEFAULT_CATEGORIES: Category[] = [
  // Fixas — 100% na 1ª quinzena
  cat('aluguel', '🏠', 'Aluguel', 'Moradia', 'Fixas', 'Inegociável', 50000, 50000),
  cat('agua', '💧', 'Água', 'Moradia', 'Fixas', 'Inegociável', 17948, 17948),
  cat('luz', '💡', 'Luz', 'Moradia', 'Fixas', 'Inegociável', 19708, 19708),
  cat('internet', '🌐', 'Internet', 'Moradia', 'Fixas', 'Inegociável', 6500, 6500),
  cat('canto', '🎤', 'Aula de canto', 'Educação/Lazer', 'Fixas', 'Inegociável', 16000, 16000),
  cat('danca', '💃', 'Aula de dança', 'Educação/Lazer', 'Fixas', 'Inegociável', 8000, 8000),
  cat('lis', '💳', 'Crédito Lis', 'Crédito', 'Fixas', 'Inegociável', 23414, 23414),
  cat('celular', '📱', 'Crédito celular', 'Comunicação', 'Fixas', 'Inegociável', 3000, 3000),
  // Alimentação doméstica — 650 + 600 aprox. (total 1.250 dos 1.400; margem vai pro mercado)
  cat('mercado', '🛒', 'Mercado', 'Alimentação doméstica', 'Alimentação', 'Necessária', 80000, 37200),
  cat('hortifruti', '🥬', 'Hortifruti', 'Alimentação doméstica', 'Alimentação', 'Necessária', 15000, 7000),
  cat('carne', '🥩', 'Carne', 'Alimentação doméstica', 'Alimentação', 'Necessária', 30000, 14000),
  cat('leite', '🥛', 'Leite', 'Alimentação doméstica', 'Alimentação', 'Necessária', 10000, 4700),
  cat('padaria', '🍞', 'Padaria', 'Alimentação doméstica', 'Alimentação', 'Necessária', 5000, 2100),
  cat('lanches', '🍕', 'Lanches/restaurante', 'Alimentação fora', 'Opcionais', 'Discricionária', 10000, 5000),
  // Transporte — 150 + 130 (limite mensal 300)
  cat('gasolina', '⛽', 'Gasolina', 'Transporte', 'Transporte', 'Necessária', 30000, 15000),
  // Opcionais
  cat('pessoais', '👕', 'Compras pessoais', 'Pessoal', 'Opcionais', 'Discricionária', 10000, 5000),
  cat('utilidades', '🧺', 'Utilidades', 'Pessoal', 'Opcionais', 'Discricionária', 15000, 7500),
  cat('hotel', '🏨', 'Hotel/viagem', 'Pessoal', 'Opcionais', 'Discricionária', 0, 0),
  cat('dizimo', '⛪', 'Dízimo', 'Religioso', 'Opcionais', 'Discricionária', 8000, 8000),
  // Necessárias espalhadas
  cat('animais', '🐕', 'Animais', 'Animais/Outros', 'Imprevistos', 'Necessária', 5000, 2500),
  cat('farmacia', '💊', 'Farmácia', 'Saúde', 'Imprevistos', 'Necessária', 15000, 8000),
  // Proteção
  cat('colchao', '🛡️', 'Colchão de imprevistos', 'Proteção', 'Imprevistos', 'Proteção', 20000, 10000),
  cat('eventuais', '🚗', 'Eventuais/veículo', 'Proteção', 'Imprevistos', 'Proteção', 8000, 4000),
  // Patrimônio (não é consumo)
  cat('poupanca', '💰', 'Poupança', 'Patrimônio', 'Patrimônio', 'Proteção', 40000, 20000),
].map((x, i) => ({
  ...x, order: i,
  ...(x.id === 'gasolina' ? { q1Cents: 15000, q2Cents: 13000 } : {}), // 150 + 130
  ...(x.id === 'farmacia' ? { q1Cents: 8000, q2Cents: 7000 } : {}),  // 80 + 70
}));

// Regras de estabelecimento → categoria (palavras-chave iniciais).
export const KEYWORD_RULES: { match: string[]; categoryId: string }[] = [
  { match: ['mercado', 'supermercado', 'hiper', 'atacad', 'sao luiz', 'são luiz', 'carrefour', 'extra', 'assai', 'atacadao', 'atacão'], categoryId: 'mercado' },
  { match: ['posto', 'gasolina', 'shell', 'petrobras', 'ipiranga', 'ibr'], categoryId: 'gasolina' },
  { match: ['farmacia', 'farmácia', 'drogaria', 'raia', 'drogasil', 'pague menos', 'sa??o jo??o', 'sao joao', 'drogaria sao paulo'], categoryId: 'farmacia' },
  { match: ['padaria', 'panificadora', 'pao', 'pão'], categoryId: 'padaria' },
  { match: ['acougue', 'açougue', 'carnes', 'frigorifico', 'frigorífico'], categoryId: 'carne' },
  { match: ['sacolao', 'sacolão', 'hortifruti', 'verdura', 'frutaria', 'quitanda'], categoryId: 'hortifruti' },
  { match: ['pizzaria', 'lanchonete', 'pastelaria', 'hamburguer', 'hambúrguer', 'burger', 'restaurante', 'comida', 'sushi', 'churrascaria', 'esfiha', 'marmita'], categoryId: 'lanches' },
  { match: ['pet', 'petz', 'cobasi', 'agropecuaria', 'agropecuária'], categoryId: 'animais' },
  { match: ['leite', 'laticinio', 'laticínio'], categoryId: 'leite' },
];
