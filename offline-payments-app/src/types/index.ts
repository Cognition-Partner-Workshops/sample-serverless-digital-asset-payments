export interface Invoice {
  invoiceId: string;
  address: string;
  path: string;
  currency: 'ETH' | 'ERC20';
  tokenAddress: string | null;
  tokenSymbol: string;
  amount: string;
  decimals?: number;
  status: 'pending' | 'paid' | 'swept' | 'cancelled';
  createdAt: string;
  paidAt?: string;
  sweptAt?: string;
  updatedAt?: string;
  syncStatus: 'synced' | 'pending_sync' | 'offline_created';
  lastSyncedAt?: string;
}

export interface Due {
  dueId: string;
  invoiceId: string;
  description: string;
  amount: string;
  currency: string;
  dueDate: string;
  status: 'pending' | 'paid' | 'overdue' | 'cancelled';
  createdAt: string;
  paidAt?: string;
  syncStatus: 'synced' | 'pending_sync' | 'offline_created';
  lastSyncedAt?: string;
}

export interface OfflinePaymentToken {
  tokenId: string;
  invoiceId: string;
  amount: string;
  currency: string;
  tokenAddress?: string;
  tokenSymbol: string;
  recipientAddress: string;
  createdAt: string;
  expiresAt: string;
  status: 'pending' | 'processed' | 'expired' | 'failed';
  signature: string;
  nonce: string;
  processedAt?: string;
  errorMessage?: string;
}

export interface SyncQueueItem {
  id: string;
  operation: 'create' | 'update' | 'delete';
  entityType: 'invoice' | 'due' | 'payment';
  entityId: string;
  data: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastAttemptAt?: string;
  errorMessage?: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
}

export interface Backup {
  backupId: string;
  createdAt: string;
  type: 'manual' | 'automatic';
  invoiceCount: number;
  dueCount: number;
  paymentTokenCount: number;
  data: {
    invoices: Invoice[];
    dues: Due[];
    paymentTokens: OfflinePaymentToken[];
  };
}

export interface AppSettings {
  id: string;
  apiUrl: string;
  apiKey: string;
  autoBackupEnabled: boolean;
  backupRetentionDays: number;
  lastBackupAt?: string;
  syncIntervalMs: number;
}
