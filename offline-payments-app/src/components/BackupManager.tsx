'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  createBackup,
  getBackups,
  restoreBackup,
  deleteBackup,
  exportBackupToFile,
  importBackupFromFile,
  getBackupStats,
} from '@/lib/backup';
import type { Backup } from '@/types';

export default function BackupManager() {
  const [backups, setBackups] = useState<Backup[]>([]);
  const [stats, setStats] = useState<{
    totalBackups: number;
    lastBackupAt: string | null;
    totalSize: number;
  } | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isRestoring, setIsRestoring] = useState<string | null>(null);

  const loadBackups = useCallback(async () => {
    const [backupList, backupStats] = await Promise.all([
      getBackups(),
      getBackupStats(),
    ]);
    setBackups(backupList);
    setStats(backupStats);
  }, []);

  useEffect(() => {
    loadBackups();
  }, [loadBackups]);

  const handleCreateBackup = async () => {
    setIsCreating(true);
    try {
      await createBackup('manual');
      await loadBackups();
    } catch (error) {
      console.error('Failed to create backup:', error);
      alert('Failed to create backup');
    } finally {
      setIsCreating(false);
    }
  };

  const handleRestoreBackup = async (backupId: string) => {
    if (
      !confirm(
        'Are you sure you want to restore this backup? This will replace all current data.'
      )
    ) {
      return;
    }

    setIsRestoring(backupId);
    try {
      await restoreBackup(backupId);
      alert('Backup restored successfully');
      await loadBackups();
    } catch (error) {
      console.error('Failed to restore backup:', error);
      alert('Failed to restore backup');
    } finally {
      setIsRestoring(null);
    }
  };

  const handleDeleteBackup = async (backupId: string) => {
    if (!confirm('Are you sure you want to delete this backup?')) {
      return;
    }

    try {
      await deleteBackup(backupId);
      await loadBackups();
    } catch (error) {
      console.error('Failed to delete backup:', error);
      alert('Failed to delete backup');
    }
  };

  const handleExportBackup = async (backupId: string) => {
    try {
      const jsonData = await exportBackupToFile(backupId);
      const blob = new Blob([jsonData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-${backupId}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export backup:', error);
      alert('Failed to export backup');
    }
  };

  const handleImportBackup = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      await importBackupFromFile(text);
      await loadBackups();
      alert('Backup imported successfully');
    } catch (error) {
      console.error('Failed to import backup:', error);
      alert('Failed to import backup: Invalid file format');
    }

    event.target.value = '';
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Backup Statistics</h2>

        {stats && (
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-gray-50 rounded p-4">
              <p className="text-sm text-gray-500">Total Backups</p>
              <p className="text-2xl font-bold">{stats.totalBackups}</p>
            </div>
            <div className="bg-gray-50 rounded p-4">
              <p className="text-sm text-gray-500">Last Backup</p>
              <p className="text-lg font-medium">
                {stats.lastBackupAt
                  ? new Date(stats.lastBackupAt).toLocaleString()
                  : 'Never'}
              </p>
            </div>
            <div className="bg-gray-50 rounded p-4">
              <p className="text-sm text-gray-500">Total Size</p>
              <p className="text-2xl font-bold">{formatSize(stats.totalSize)}</p>
            </div>
          </div>
        )}

        <div className="flex gap-4">
          <button
            onClick={handleCreateBackup}
            disabled={isCreating}
            className={`flex-1 py-2 px-4 rounded font-medium transition-colors ${
              isCreating
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isCreating ? 'Creating...' : 'Create Backup Now'}
          </button>

          <label className="flex-1">
            <span
              className="block w-full py-2 px-4 rounded font-medium text-center cursor-pointer bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
            >
              Import Backup
            </span>
            <input
              type="file"
              accept=".json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-4 border-b">
          <h2 className="text-xl font-semibold">Backup History</h2>
        </div>

        {backups.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No backups yet. Create one above.
          </div>
        ) : (
          <div className="divide-y">
            {backups.map((backup) => (
              <div
                key={backup.backupId}
                className="p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {new Date(backup.createdAt).toLocaleString()}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          backup.type === 'automatic'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-green-100 text-green-800'
                        }`}
                      >
                        {backup.type}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500">
                      {backup.invoiceCount} invoices, {backup.dueCount} dues,{' '}
                      {backup.paymentTokenCount} tokens
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRestoreBackup(backup.backupId)}
                      disabled={isRestoring === backup.backupId}
                      className="px-3 py-1 text-sm bg-yellow-100 text-yellow-700 rounded hover:bg-yellow-200 transition-colors disabled:opacity-50"
                    >
                      {isRestoring === backup.backupId
                        ? 'Restoring...'
                        : 'Restore'}
                    </button>
                    <button
                      onClick={() => handleExportBackup(backup.backupId)}
                      className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
                    >
                      Export
                    </button>
                    <button
                      onClick={() => handleDeleteBackup(backup.backupId)}
                      className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
