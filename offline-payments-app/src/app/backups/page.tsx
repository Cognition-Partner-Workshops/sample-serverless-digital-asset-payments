'use client';

import BackupManager from '@/components/BackupManager';

export default function BackupsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Backups</h1>
        <p className="text-gray-500 mt-1">
          Create, restore, and manage backups of your payment data. Automatic daily backups keep your data safe.
        </p>
      </div>

      <BackupManager />
    </div>
  );
}
