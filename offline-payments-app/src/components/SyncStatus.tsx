'use client';

import { useEffect, useState, useCallback } from 'react';
import { db } from '@/lib/db';
import { triggerSync, getOnlineStatus } from '@/lib/sync-manager';

export default function SyncStatus() {
  const [pendingCount, setPendingCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState<{
    processed: number;
    failed: number;
  } | null>(null);

  const loadCounts = useCallback(async () => {
    const pending = await db.syncQueue
      .where('status')
      .equals('pending')
      .count();
    const failed = await db.syncQueue.where('status').equals('failed').count();
    setPendingCount(pending);
    setFailedCount(failed);
  }, []);

  useEffect(() => {
    loadCounts();
    const interval = setInterval(loadCounts, 5000);
    return () => clearInterval(interval);
  }, [loadCounts]);

  const handleSync = async () => {
    if (!getOnlineStatus()) {
      alert('Cannot sync while offline');
      return;
    }

    setIsSyncing(true);
    try {
      const result = await triggerSync();
      setLastSyncResult(result);
      await loadCounts();
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <h3 className="text-lg font-semibold mb-3">Sync Status</h3>

      <div className="space-y-2 mb-4">
        <div className="flex justify-between items-center">
          <span className="text-gray-600">Pending items:</span>
          <span
            className={`font-medium ${
              pendingCount > 0 ? 'text-yellow-600' : 'text-green-600'
            }`}
          >
            {pendingCount}
          </span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-gray-600">Failed items:</span>
          <span
            className={`font-medium ${
              failedCount > 0 ? 'text-red-600' : 'text-green-600'
            }`}
          >
            {failedCount}
          </span>
        </div>
      </div>

      {lastSyncResult && (
        <div className="mb-4 p-2 bg-gray-50 rounded text-sm">
          <p>
            Last sync: {lastSyncResult.processed} processed,{' '}
            {lastSyncResult.failed} failed
          </p>
        </div>
      )}

      <button
        onClick={handleSync}
        disabled={isSyncing || !getOnlineStatus()}
        className={`w-full py-2 px-4 rounded font-medium transition-colors ${
          isSyncing || !getOnlineStatus()
            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
            : 'bg-blue-600 text-white hover:bg-blue-700'
        }`}
      >
        {isSyncing ? 'Syncing...' : 'Sync Now'}
      </button>
    </div>
  );
}
