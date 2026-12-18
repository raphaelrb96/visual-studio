export type LedgerScope = 'public' | 'user';

export type LedgerAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'credit'
  | 'debit'
  | 'adjustment'
  | 'reversal'
  | 'status_change'
  | (string & {});

export interface LedgerActor {
  id: string; // uid do usuário, 'system', 'cron', etc.
  type: 'user' | 'admin' | 'system' | 'api';
  label?: string; // nome público ou identificador não-sensível
}

export interface LedgerEntry<TMetadata = Record<string, unknown>> {
  id?: string;
  scope: LedgerScope;
  ownerId: string | null; // obrigatório quando scope === 'user'; null quando 'public'
  entityType: string; // ex: 'wallet', 'effect', 'style', 'video_model', 'cash_entry', 'job'
  entityId: string; // ID do recurso afetado
  action: LedgerAction;
  actor: LedgerActor;
  // Para ledgers financeiras ou de saldo/cotas (opcional)
  amount?: number; // positivo ou negativo
  currency?: string; // ex: 'BRL', 'USD', 'CREDITS'
  balanceBefore?: number;
  balanceAfter?: number;
  // Para ledgers de estado/auditoria (opcional)
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  diffKeys?: string[]; // lista dos campos alterados
  // Confiabilidade e integridade
  idempotencyKey: string; // evita duplicidade em retentativas
  reason?: string; // motivo legível da operação
  metadata?: TMetadata;
  // Encadeamento criptográfico opcional (tamper-evident)
  previousHash?: string;
  hash?: string;
  timestampIso: string;
  createdAt?: unknown;
}
