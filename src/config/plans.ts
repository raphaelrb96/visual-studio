/**
 * Vídeo Turbo — Catálogo Oficial de Planos e Regras de Precificação (Source of Truth)
 *
 * REGRAS IMUTÁVEIS:
 * - Todos os valores monetários são armazenados e processados em CENTAVOS (inteiros).
 * - Espelhado 1:1 com o gateway de pagamento.
 * - Ordem de consumo de créditos: 1º `recurringCredits` (expira no ciclo) -> 2º `oneOffCredits` (não expira).
 */

export type PlanCategory = 'agency' | 'pack' | 'saas';
export type BillingCycle = 'monthly' | 'one_time';

export type AgencyPlanId =
  | 'agency_start'
  | 'agency_pro'
  | 'agency_super'
  | 'agency_max'
  | 'agency_ultra';

export type PackPlanId = 'pack_flash' | 'pack_turbo' | 'pack_combo';

export type SaasPlanId = 'saas_prata' | 'saas_ouro' | 'saas_diamante';

export type PlanId = AgencyPlanId | PackPlanId | SaasPlanId;

export interface PlanDefinition {
  readonly id: PlanId;
  readonly category: PlanCategory;
  readonly name: string;
  readonly billing: BillingCycle;
  /** Preço em centavos (inteiro). Ex.: 40000 = R$ 400,00 */
  readonly priceCents: number;
  /** Quantidade de créditos/vídeos concedidos por ciclo ou pacote (null para SaaS controlado por feature flags) */
  readonly videosIncluded: number | null;
  /** Preço unitário por vídeo em centavos (para exibição de ancoragem) */
  readonly unitPriceCents: number | null;
  readonly badge?: string;
  readonly highlighted?: boolean;
  readonly tagline: string;
  readonly features: readonly string[];
  readonly ctaLabel: string;
  readonly registerQuery: string;
}

export const CREDIT_RULES = Object.freeze({
  consumptionOrder: ['recurringCredits', 'oneOffCredits'] as const,
  recurringExpiresOnCycleEnd: true,
  oneOffNeverExpires: true,
  atomicDebitBeforeEnqueue: true,
  autoRefundLedgerOnFinalWorkerFailure: true,
});

export const PLANS: Readonly<Record<PlanId, PlanDefinition>> = Object.freeze({
  // =========================================================================
  // 2.1 Agência Mensal (Recorrência — Operação de Volume)
  // =========================================================================
  agency_start: Object.freeze({
    id: 'agency_start',
    category: 'agency',
    name: 'Start',
    billing: 'monthly',
    priceCents: 40000,
    videosIncluded: 4,
    unitPriceCents: 10000,
    tagline: 'Presença constante toda semana.',
    features: [
      '4 vídeos prontos por mês',
      'Briefing guiado + entrega agendada',
      'Locução neural e legendas dinâmicas',
      'Formatos 9:16 e 16:9',
    ],
    ctaLabel: 'Ativar Start',
    registerQuery: '/register?intent=corporate&mode=agency&plan=agency_start',
  }),

  agency_pro: Object.freeze({
    id: 'agency_pro',
    category: 'agency',
    name: 'Pro',
    billing: 'monthly',
    priceCents: 100000,
    videosIncluded: 10,
    unitPriceCents: 10000,
    badge: 'Mais Escolhido',
    highlighted: true,
    tagline: 'Para empresas que anunciam toda semana.',
    features: [
      '10 vídeos prontos por mês',
      'Prioridade na agenda de entregas',
      'Variações de gancho para testes A/B',
      'Identidade visual da sua marca',
    ],
    ctaLabel: 'Ativar Pro',
    registerQuery: '/register?intent=corporate&mode=agency&plan=agency_pro',
  }),

  agency_super: Object.freeze({
    id: 'agency_super',
    category: 'agency',
    name: 'Super',
    billing: 'monthly',
    priceCents: 300000,
    videosIncluded: 30,
    unitPriceCents: 10000,
    tagline: '1 vídeo profissional por dia no ar.',
    features: [
      '30 vídeos prontos por mês',
      'Calendário diário de publicação',
      'Múltiplos formatos e criativos de oferta',
      'Atendimento dedicado',
    ],
    ctaLabel: 'Ativar Super',
    registerQuery: '/register?intent=corporate&mode=agency&plan=agency_super',
  }),

  agency_max: Object.freeze({
    id: 'agency_max',
    category: 'agency',
    name: 'Max',
    billing: 'monthly',
    priceCents: 500000,
    videosIncluded: 60,
    unitPriceCents: 8333,
    badge: '-17% / vídeo',
    tagline: 'Escala agressiva de tráfego pago.',
    features: [
      '60 vídeos prontos por mês',
      'R$ 83,33 por vídeo entregue',
      'Esteira contínua de testes de criativos',
      'Gestão multi-campanha',
    ],
    ctaLabel: 'Ativar Max',
    registerQuery: '/register?intent=corporate&mode=agency&plan=agency_max',
  }),

  agency_ultra: Object.freeze({
    id: 'agency_ultra',
    category: 'agency',
    name: 'Ultra',
    billing: 'monthly',
    priceCents: 800000,
    videosIncluded: 120,
    unitPriceCents: 6667,
    badge: '-33% / vídeo',
    tagline: 'Operação de volume para grandes marcas.',
    features: [
      '120 vídeos prontos por mês',
      'R$ 66,67 por vídeo entregue',
      'Máxima prioridade na produção',
      'Múltiplas marcas e canais',
    ],
    ctaLabel: 'Ativar Ultra',
    registerQuery: '/register?intent=corporate&mode=agency&plan=agency_ultra',
  }),

  // =========================================================================
  // 2.2 Pacotes Avulsos (Pagamento Único — Sem Recorrência)
  // =========================================================================
  pack_flash: Object.freeze({
    id: 'pack_flash',
    category: 'pack',
    name: 'Flash',
    billing: 'one_time',
    priceCents: 15000,
    videosIncluded: 1,
    unitPriceCents: 15000,
    tagline: '1 vídeo sob demanda, sem compromisso.',
    features: [
      '1 vídeo personalizado em HD',
      'Crédito avulso que não expira',
      'Escolha de tema, voz e personagem',
      'Download direto para WhatsApp ou redes',
    ],
    ctaLabel: 'Comprar Flash',
    registerQuery: '/register?intent=personal&mode=package&plan=pack_flash',
  }),

  pack_turbo: Object.freeze({
    id: 'pack_turbo',
    category: 'pack',
    name: 'Turbo',
    billing: 'one_time',
    priceCents: 25000,
    videosIncluded: 2,
    unitPriceCents: 12500,
    badge: 'Economize R$ 50',
    tagline: '2 vídeos prontos para usar quando quiser.',
    features: [
      '2 vídeos personalizados em HD',
      'R$ 125,00 por vídeo (sem mensalidade)',
      'Créditos avulsos nunca expiram',
      'Todos os temas e personagens liberados',
    ],
    ctaLabel: 'Comprar Turbo',
    registerQuery: '/register?intent=personal&mode=package&plan=pack_turbo',
  }),

  pack_combo: Object.freeze({
    id: 'pack_combo',
    category: 'pack',
    name: 'Combo',
    billing: 'one_time',
    priceCents: 30000,
    videosIncluded: 3,
    unitPriceCents: 10000,
    badge: 'Mais Vantajoso',
    highlighted: true,
    tagline: '3 vídeos pagando preço de agência, sem recorrência.',
    features: [
      '3 vídeos personalizados em HD',
      'R$ 100,00 por vídeo (economize R$ 150)',
      'Créditos avulsos nunca expiram',
      'Entrega prioritária em alta definição',
    ],
    ctaLabel: 'Comprar Combo',
    registerQuery: '/register?intent=personal&mode=package&plan=pack_combo',
  }),

  // =========================================================================
  // 2.3 Assinatura SaaS (Recorrência — Autoatendimento)
  // =========================================================================
  saas_prata: Object.freeze({
    id: 'saas_prata',
    category: 'saas',
    name: 'Prata',
    billing: 'monthly',
    priceCents: 9700,
    videosIncluded: null,
    unitPriceCents: null,
    tagline: 'Comece a criar no estúdio self-service.',
    features: [
      'Acesso completo ao motor self-service',
      'Fila padrão de renderização',
      'Exportação em resolução 1080p',
      'Limites mensais configuráveis por cota',
    ],
    ctaLabel: 'Assinar Prata',
    registerQuery: '/register?intent=creative&mode=saas&plan=saas_prata',
  }),

  saas_ouro: Object.freeze({
    id: 'saas_ouro',
    category: 'saas',
    name: 'Ouro',
    billing: 'monthly',
    priceCents: 19700,
    videosIncluded: null,
    unitPriceCents: null,
    badge: 'Mais Popular',
    highlighted: true,
    tagline: 'Para criadores e negócios em ritmo constante.',
    features: [
      'Fila prioritária de renderização',
      'Maior cota de projetos simultâneos',
      'Presets customizados de marca',
      'Remoção total de marca d’água',
    ],
    ctaLabel: 'Assinar Ouro',
    registerQuery: '/register?intent=creative&mode=saas&plan=saas_ouro',
  }),

  saas_diamante: Object.freeze({
    id: 'saas_diamante',
    category: 'saas',
    name: 'Diamante',
    billing: 'monthly',
    priceCents: 49700,
    videosIncluded: null,
    unitPriceCents: null,
    badge: 'API & Escala',
    tagline: 'Máxima performance para agências e integrações.',
    features: [
      'Máxima prioridade no Cloud Tasks',
      'Acesso à API externa com API Key',
      'Webhooks de saída em tempo real',
      'Maior concorrência de jobs simultâneos',
    ],
    ctaLabel: 'Assinar Diamante',
    registerQuery: '/register?intent=creative&mode=saas&plan=saas_diamante',
  }),
});

export const AGENCY_PLANS: readonly PlanDefinition[] = Object.freeze([
  PLANS.agency_start,
  PLANS.agency_pro,
  PLANS.agency_super,
  PLANS.agency_max,
  PLANS.agency_ultra,
]);

export const PACK_PLANS: readonly PlanDefinition[] = Object.freeze([
  PLANS.pack_flash,
  PLANS.pack_turbo,
  PLANS.pack_combo,
]);

export const SAAS_PLANS: readonly PlanDefinition[] = Object.freeze([
  PLANS.saas_prata,
  PLANS.saas_ouro,
  PLANS.saas_diamante,
]);

export function getPlanById(id: string): PlanDefinition | undefined {
  return (PLANS as Record<string, PlanDefinition | undefined>)[id];
}

export function formatCentsBRL(cents: number, showDecimals = false): string {
  const value = cents / 100;
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: showDecimals || cents % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  });
}
