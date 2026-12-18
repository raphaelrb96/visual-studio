export type CashDirection = 'inflow' | 'outflow';

export type InflowCategory =
  | 'aporte_socios'
  | 'capital_giro'
  | 'assinaturas_saas'
  | 'pacotes_creditos'
  | 'rendimentos_financeiros'
  | 'reembolso_fornecedor'
  | 'outros_recebimentos';

export type OutflowCategory =
  | 'infra_ia_apis'
  | 'marketing_aquisicao'
  | 'infra_cloud_workers'
  | 'pessoal_folha'
  | 'comissoes_afiliados'
  | 'impostos_tributos'
  | 'taxas_gateway'
  | 'estornos_chargebacks'
  | 'pro_labore_socios'
  | 'softwares_saas';

export type CashEntryCategory = InflowCategory | OutflowCategory;

export type CashPaymentMethod =
  | 'pix'
  | 'boleto'
  | 'transferencia'
  | 'cartao_credito'
  | 'cartao_debito'
  | 'stripe_payout'
  | 'outro';

export type CostCenter =
  | 'ia_render'
  | 'infra_cloud'
  | 'marketing'
  | 'comercial_afiliados'
  | 'engenharia'
  | 'administrativo'
  | 'societario';

export type CashEntryStatus = 'paid' | 'pending';

export interface CashEntry {
  id: string;
  direction: CashDirection;
  description: string;
  amount: number;
  category: CashEntryCategory;
  costCenter?: CostCenter;
  paymentMethod: CashPaymentMethod;
  status: CashEntryStatus;
  entryDateIso: string; // YYYY-MM-DDT12:00:00.000Z
  paidAtIso?: string | null;
  dueDateIso?: string | null;
  counterparty?: string;
  relatedPlanOrJobId?: string;
  invoiceOrDocNumber?: string;
  notes?: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
