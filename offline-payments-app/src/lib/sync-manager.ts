import { v4 as uuidv4 } from 'uuid';
import { db, getSettings } from './db';
import type { Invoice, Due, SyncQueueItem } from '@/types';
import {
  getPendingPaymentTokens,
  markTokenAsProcessed,
  markTokenAsFailed,
  validatePaymentToken,
  cleanupExpiredTokens,
} from './offline-token';

let isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
let syncInProgress = false;
const syncListeners: ((online: boolean) => void)[] = [];

export function getOnlineStatus(): boolean {
  return isOnline;
}

export function addOnlineStatusListener(
  listener: (online: boolean) => void
): () => void {
  syncListeners.push(listener);
  return () => {
    const index = syncListeners.indexOf(listener);
    if (index > -1) {
      syncListeners.splice(index, 1);
    }
  };
}

function notifyListeners(): void {
  syncListeners.forEach((listener) => listener(isOnline));
}

export function initializeOnlineStatusListener(): void {
  if (typeof window === 'undefined') return;

  window.addEventListener('online', () => {
    isOnline = true;
    notifyListeners();
    triggerSync();
  });

  window.addEventListener('offline', () => {
    isOnline = false;
    notifyListeners();
  });
}

export async function addToSyncQueue(
  operation: SyncQueueItem['operation'],
  entityType: SyncQueueItem['entityType'],
  entityId: string,
  data: Record<string, unknown>
): Promise<void> {
  const item: SyncQueueItem = {
    id: uuidv4(),
    operation,
    entityType,
    entityId,
    data,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: 'pending',
  };

  await db.syncQueue.add(item);

  if (isOnline) {
    triggerSync();
  }
}

export async function getPendingSyncItems(): Promise<SyncQueueItem[]> {
  return db.syncQueue.where('status').equals('pending').toArray();
}

export async function getFailedSyncItems(): Promise<SyncQueueItem[]> {
  return db.syncQueue.where('status').equals('failed').toArray();
}

async function processInvoiceSync(
  item: SyncQueueItem,
  apiUrl: string,
  apiKey: string
): Promise<void> {
  const headers = {
    'Content-Type': 'application/json',
    'X-API-Key': apiKey,
  };

  switch (item.operation) {
    case 'create': {
      const response = await fetch(`${apiUrl}generateInvoice`, {
        method: 'POST',
        headers,
        body: JSON.stringify(item.data),
      });

      if (!response.ok) {
        throw new Error(`Failed to create invoice: ${response.statusText}`);
      }

      const result = await response.json();
      await db.invoices.update(item.entityId, {
        invoiceId: result.invoiceId,
        address: result.address,
        syncStatus: 'synced',
        lastSyncedAt: new Date().toISOString(),
      });
      break;
    }
    case 'update': {
      const response = await fetch(`${apiUrl}invoices/${item.entityId}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(item.data),
      });

      if (!response.ok) {
        throw new Error(`Failed to update invoice: ${response.statusText}`);
      }

      await db.invoices.update(item.entityId, {
        syncStatus: 'synced',
        lastSyncedAt: new Date().toISOString(),
      });
      break;
    }
    case 'delete': {
      const response = await fetch(`${apiUrl}invoices/${item.entityId}`, {
        method: 'DELETE',
        headers,
      });

      if (!response.ok) {
        throw new Error(`Failed to delete invoice: ${response.statusText}`);
      }
      break;
    }
  }
}

async function processDueSync(
  item: SyncQueueItem,
  apiUrl: string,
  apiKey: string
): Promise<void> {
  const headers = {
    'Content-Type': 'application/json',
    'X-API-Key': apiKey,
  };

  switch (item.operation) {
    case 'create':
    case 'update': {
      await db.dues.update(item.entityId, {
        syncStatus: 'synced',
        lastSyncedAt: new Date().toISOString(),
      });
      break;
    }
    case 'delete': {
      console.log(`Due ${item.entityId} deleted locally`, apiUrl, headers);
      break;
    }
  }
}

async function processPaymentSync(
  apiUrl: string,
  apiKey: string
): Promise<void> {
  await cleanupExpiredTokens();

  const pendingTokens = await getPendingPaymentTokens();

  for (const token of pendingTokens) {
    const validation = validatePaymentToken(token);
    if (!validation.valid) {
      await markTokenAsFailed(token.tokenId, validation.reason || 'Invalid token');
      continue;
    }

    try {
      const response = await fetch(`${apiUrl}invoices/${token.invoiceId}`, {
        method: 'GET',
        headers: {
          'X-API-Key': apiKey,
        },
      });

      if (response.ok) {
        const invoice = await response.json();
        if (invoice.status === 'paid' || invoice.status === 'swept') {
          await markTokenAsProcessed(token.tokenId);
        }
      }
    } catch (error) {
      console.error(`Error processing payment token ${token.tokenId}:`, error);
    }
  }
}

async function processSyncItem(
  item: SyncQueueItem,
  apiUrl: string,
  apiKey: string
): Promise<void> {
  await db.syncQueue.update(item.id, {
    status: 'processing',
    attempts: item.attempts + 1,
    lastAttemptAt: new Date().toISOString(),
  });

  try {
    switch (item.entityType) {
      case 'invoice':
        await processInvoiceSync(item, apiUrl, apiKey);
        break;
      case 'due':
        await processDueSync(item, apiUrl, apiKey);
        break;
      case 'payment':
        await processPaymentSync(apiUrl, apiKey);
        break;
    }

    await db.syncQueue.update(item.id, { status: 'completed' });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    const newStatus = item.attempts >= 3 ? 'failed' : 'pending';

    await db.syncQueue.update(item.id, {
      status: newStatus,
      errorMessage,
    });

    if (newStatus === 'failed') {
      console.error(`Sync item ${item.id} failed after 3 attempts:`, errorMessage);
    }
  }
}

export async function triggerSync(): Promise<{
  processed: number;
  failed: number;
}> {
  if (!isOnline || syncInProgress) {
    return { processed: 0, failed: 0 };
  }

  syncInProgress = true;
  let processed = 0;
  let failed = 0;

  try {
    const settings = await getSettings();
    if (!settings?.apiUrl || !settings?.apiKey) {
      console.warn('API settings not configured, skipping sync');
      return { processed: 0, failed: 0 };
    }

    const pendingItems = await getPendingSyncItems();

    for (const item of pendingItems) {
      try {
        await processSyncItem(item, settings.apiUrl, settings.apiKey);
        processed++;
      } catch {
        failed++;
      }
    }

    await processPaymentSync(settings.apiUrl, settings.apiKey);

    await cleanupCompletedSyncItems();
  } finally {
    syncInProgress = false;
  }

  return { processed, failed };
}

async function cleanupCompletedSyncItems(): Promise<void> {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await db.syncQueue
    .where('status')
    .equals('completed')
    .filter((item) => item.createdAt < oneDayAgo)
    .delete();
}

export async function retrySyncItem(itemId: string): Promise<void> {
  await db.syncQueue.update(itemId, {
    status: 'pending',
    attempts: 0,
    errorMessage: undefined,
  });

  if (isOnline) {
    triggerSync();
  }
}

export async function fetchInvoicesFromServer(): Promise<Invoice[]> {
  const settings = await getSettings();
  if (!settings?.apiUrl || !settings?.apiKey) {
    throw new Error('API settings not configured');
  }

  const response = await fetch(`${settings.apiUrl}invoices`, {
    headers: {
      'X-API-Key': settings.apiKey,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch invoices: ${response.statusText}`);
  }

  const data = await response.json();
  const invoices: Invoice[] = data.invoices.map(
    (inv: Record<string, unknown>) => ({
      ...inv,
      syncStatus: 'synced',
      lastSyncedAt: new Date().toISOString(),
    })
  );

  for (const invoice of invoices) {
    const existing = await db.invoices.get(invoice.invoiceId);
    if (existing) {
      if (existing.syncStatus !== 'offline_created') {
        await db.invoices.update(invoice.invoiceId, invoice);
      }
    } else {
      await db.invoices.add(invoice);
    }
  }

  return invoices;
}

export async function syncDuesFromInvoices(): Promise<Due[]> {
  const invoices = await db.invoices.toArray();
  const dues: Due[] = [];

  for (const invoice of invoices) {
    if (invoice.status === 'pending') {
      const existingDue = await db.dues
        .where('invoiceId')
        .equals(invoice.invoiceId)
        .first();

      if (!existingDue) {
        const due: Due = {
          dueId: uuidv4(),
          invoiceId: invoice.invoiceId,
          description: `Payment for ${invoice.tokenSymbol} invoice`,
          amount: invoice.amount,
          currency: invoice.tokenSymbol,
          dueDate: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
          ).toISOString(),
          status: 'pending',
          createdAt: new Date().toISOString(),
          syncStatus: 'synced',
        };
        await db.dues.add(due);
        dues.push(due);
      } else {
        dues.push(existingDue);
      }
    }
  }

  return dues;
}
