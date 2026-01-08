import Dexie, { type EntityTable } from 'dexie';
import type {
  Invoice,
  Due,
  OfflinePaymentToken,
  SyncQueueItem,
  Backup,
  AppSettings,
} from '@/types';

class OfflinePaymentsDB extends Dexie {
  invoices!: EntityTable<Invoice, 'invoiceId'>;
  dues!: EntityTable<Due, 'dueId'>;
  paymentTokens!: EntityTable<OfflinePaymentToken, 'tokenId'>;
  syncQueue!: EntityTable<SyncQueueItem, 'id'>;
  backups!: EntityTable<Backup, 'backupId'>;
  settings!: EntityTable<AppSettings, 'id'>;

  constructor() {
    super('OfflinePaymentsDB');

    this.version(1).stores({
      invoices:
        'invoiceId, address, status, syncStatus, createdAt, currency, tokenSymbol',
      dues: 'dueId, invoiceId, status, syncStatus, dueDate, createdAt',
      paymentTokens:
        'tokenId, invoiceId, status, createdAt, expiresAt, recipientAddress',
      syncQueue: 'id, operation, entityType, entityId, status, createdAt',
      backups: 'backupId, createdAt, type',
      settings: 'id',
    });
  }
}

export const db = new OfflinePaymentsDB();

export async function initializeSettings(): Promise<AppSettings> {
  const existingSettings = await db.settings.get('default');
  if (existingSettings) {
    return existingSettings;
  }

  const defaultSettings: AppSettings = {
    id: 'default',
    apiUrl: '',
    apiKey: '',
    autoBackupEnabled: true,
    backupRetentionDays: 7,
    syncIntervalMs: 30000,
  };

  await db.settings.add(defaultSettings);
  return defaultSettings;
}

export async function getSettings(): Promise<AppSettings | undefined> {
  return db.settings.get('default');
}

export async function updateSettings(
  updates: Partial<AppSettings>
): Promise<void> {
  await db.settings.update('default', updates);
}
