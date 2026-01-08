import { v4 as uuidv4 } from 'uuid';
import { db, getSettings, updateSettings } from './db';
import type { Backup } from '@/types';

export async function createBackup(
  type: 'manual' | 'automatic' = 'manual'
): Promise<Backup> {
  const invoices = await db.invoices.toArray();
  const dues = await db.dues.toArray();
  const paymentTokens = await db.paymentTokens.toArray();

  const backup: Backup = {
    backupId: uuidv4(),
    createdAt: new Date().toISOString(),
    type,
    invoiceCount: invoices.length,
    dueCount: dues.length,
    paymentTokenCount: paymentTokens.length,
    data: {
      invoices,
      dues,
      paymentTokens,
    },
  };

  await db.backups.add(backup);
  await updateSettings({ lastBackupAt: backup.createdAt });

  await cleanupOldBackups();

  return backup;
}

export async function getBackups(): Promise<Backup[]> {
  return db.backups.orderBy('createdAt').reverse().toArray();
}

export async function getBackup(backupId: string): Promise<Backup | undefined> {
  return db.backups.get(backupId);
}

export async function restoreBackup(backupId: string): Promise<void> {
  const backup = await db.backups.get(backupId);
  if (!backup) {
    throw new Error('Backup not found');
  }

  await db.transaction(
    'rw',
    [db.invoices, db.dues, db.paymentTokens],
    async () => {
      await db.invoices.clear();
      await db.dues.clear();
      await db.paymentTokens.clear();

      if (backup.data.invoices.length > 0) {
        await db.invoices.bulkAdd(backup.data.invoices);
      }
      if (backup.data.dues.length > 0) {
        await db.dues.bulkAdd(backup.data.dues);
      }
      if (backup.data.paymentTokens.length > 0) {
        await db.paymentTokens.bulkAdd(backup.data.paymentTokens);
      }
    }
  );
}

export async function deleteBackup(backupId: string): Promise<void> {
  await db.backups.delete(backupId);
}

async function cleanupOldBackups(): Promise<void> {
  const settings = await getSettings();
  const retentionDays = settings?.backupRetentionDays || 7;
  const cutoffDate = new Date(
    Date.now() - retentionDays * 24 * 60 * 60 * 1000
  ).toISOString();

  await db.backups.where('createdAt').below(cutoffDate).delete();
}

export async function exportBackupToFile(backupId: string): Promise<string> {
  const backup = await db.backups.get(backupId);
  if (!backup) {
    throw new Error('Backup not found');
  }

  return JSON.stringify(backup, null, 2);
}

export async function importBackupFromFile(jsonData: string): Promise<Backup> {
  const backupData = JSON.parse(jsonData);

  if (
    !backupData.backupId ||
    !backupData.data ||
    !backupData.data.invoices ||
    !backupData.data.dues ||
    !backupData.data.paymentTokens
  ) {
    throw new Error('Invalid backup file format');
  }

  const newBackup: Backup = {
    ...backupData,
    backupId: uuidv4(),
    createdAt: new Date().toISOString(),
    type: 'manual',
  };

  await db.backups.add(newBackup);
  return newBackup;
}

let dailyBackupInterval: ReturnType<typeof setInterval> | null = null;

export function startDailyBackup(): void {
  if (dailyBackupInterval) {
    return;
  }

  const runBackup = async () => {
    const settings = await getSettings();
    if (!settings?.autoBackupEnabled) {
      return;
    }

    const lastBackup = settings.lastBackupAt
      ? new Date(settings.lastBackupAt)
      : null;
    const now = new Date();

    if (!lastBackup || now.getTime() - lastBackup.getTime() >= 24 * 60 * 60 * 1000) {
      try {
        await createBackup('automatic');
        console.log('Daily automatic backup completed');
      } catch (error) {
        console.error('Failed to create automatic backup:', error);
      }
    }
  };

  runBackup();

  dailyBackupInterval = setInterval(runBackup, 60 * 60 * 1000);
}

export function stopDailyBackup(): void {
  if (dailyBackupInterval) {
    clearInterval(dailyBackupInterval);
    dailyBackupInterval = null;
  }
}

export async function getBackupStats(): Promise<{
  totalBackups: number;
  lastBackupAt: string | null;
  totalSize: number;
}> {
  const backups = await db.backups.toArray();
  const settings = await getSettings();

  let totalSize = 0;
  for (const backup of backups) {
    totalSize += JSON.stringify(backup).length;
  }

  return {
    totalBackups: backups.length,
    lastBackupAt: settings?.lastBackupAt || null,
    totalSize,
  };
}
