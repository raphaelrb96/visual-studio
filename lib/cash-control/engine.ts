import type {
  CashEntry,
  CashPaymentMethod,
  CostCenter,
  InflowCategory,
  OutflowCategory,
} from '@/types/finance';

export const INFLOW_CATEGORY_META: Record<
  InflowCategory,
  { label: string; isOperational: boolean }
> = {
  assinaturas_saas: { label: 'Assinaturas SaaS', isOperational: true },
  pacotes_creditos: { label: 'Pacotes de Créditos', isOperational: true },
  rendimentos_financeiros: { label: 'Rendimentos Financeiros', isOperational: true },
  reembolso_fornecedor: { label: 'Reembolso / Crédito Fornecedor', isOperational: true },
  outros_recebimentos: { label: 'Outras Entradas', isOperational: true },
  aporte_socios: { label: 'Aporte de Sócios (Não-Op)', isOperational: false },
  capital_giro: { label: 'Capital de Giro / Empréstimo (Não-Op)', isOperational: false },
};

export const OUTFLOW_CATEGORY_META: Record<
  OutflowCategory,
  { label: string; nature: 'investment' | 'expense' }
> = {
  infra_ia_apis: { label: 'APIs de IA (Gemini, TTS, Vídeo)', nature: 'investment' },
  marketing_aquisicao: { label: 'Marketing & Aquisição (Ads)', nature: 'investment' },
  infra_cloud_workers: { label: 'Cloud, Workers FFmpeg & Storage', nature: 'expense' },
  pessoal_folha: { label: 'Folha, Engenharia & Operação', nature: 'expense' },
  comissoes_afiliados: { label: 'Comissões de Afiliados', nature: 'expense' },
  impostos_tributos: { label: 'Impostos & Guias (DAS/ISS/IR)', nature: 'expense' },
  taxas_gateway: { label: 'Taxas Gateway (Stripe/Pix)', nature: 'expense' },
  estornos_chargebacks: { label: 'Estornos & Chargebacks', nature: 'expense' },
  pro_labore_socios: { label: 'Pró-Labore & Retiradas', nature: 'expense' },
  softwares_saas: { label: 'Softwares & Ferramentas', nature: 'expense' },
};

export const PAYMENT_METHOD_LABELS: Record<CashPaymentMethod, string> = {
  pix: 'Pix',
  boleto: 'Boleto',
  transferencia: 'Transferência',
  cartao_credito: 'Cartão de Crédito',
  cartao_debito: 'Cartão de Débito',
  stripe_payout: 'Stripe Payout',
  outro: 'Outro',
};

export const COST_CENTER_LABELS: Record<CostCenter, string> = {
  ia_render: 'IA & Renderização',
  infra_cloud: 'Infraestrutura Cloud',
  marketing: 'Marketing & Growth',
  comercial_afiliados: 'Comercial & Afiliados',
  engenharia: 'Engenharia',
  administrativo: 'Administrativo',
  societario: 'Societário',
};

export interface CashControlMetrics {
  totalCashInflows: number;
  operationalInflows: number;
  nonOperationalInflows: number;
  totalOutflowsPaid: number;
  totalOutflowsPending: number;
  totalInvestments: number;
  totalExpenses: number;
  netProfit: number;
  cashFlowBalance: number;
}

export function computeCashControlMetrics(entries: CashEntry[]): CashControlMetrics {
  let operationalInflows = 0;
  let nonOperationalInflows = 0;
  let totalOutflowsPaid = 0;
  let totalOutflowsPending = 0;
  let totalInvestments = 0;
  let totalExpenses = 0;

  for (const e of entries) {
    const amount = Number(e.amount) || 0;
    if (e.direction === 'inflow') {
      if (e.status !== 'paid') continue;
      const meta = INFLOW_CATEGORY_META[e.category as InflowCategory];
      if (meta && !meta.isOperational) {
        nonOperationalInflows += amount;
      } else {
        operationalInflows += amount;
      }
    } else {
      if (e.status === 'paid') {
        totalOutflowsPaid += amount;
      } else {
        totalOutflowsPending += amount;
      }
      const meta = OUTFLOW_CATEGORY_META[e.category as OutflowCategory];
      if (meta?.nature === 'investment') {
        totalInvestments += amount;
      } else {
        totalExpenses += amount;
      }
    }
  }

  const totalCashInflows = operationalInflows + nonOperationalInflows;
  const netProfit = operationalInflows - totalInvestments - totalExpenses;
  const cashFlowBalance = totalCashInflows - totalOutflowsPaid;

  return {
    totalCashInflows,
    operationalInflows,
    nonOperationalInflows,
    totalOutflowsPaid,
    totalOutflowsPending,
    totalInvestments,
    totalExpenses,
    netProfit,
    cashFlowBalance,
  };
}
