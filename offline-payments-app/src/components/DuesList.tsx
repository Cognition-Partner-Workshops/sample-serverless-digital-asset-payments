'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { addToSyncQueue } from '@/lib/sync-manager';
import type { Due } from '@/types';

export default function DuesList() {
  const dues = useLiveQuery(() =>
    db.dues.orderBy('dueDate').toArray()
  );

  const handleMarkAsPaid = async (due: Due) => {
    try {
      await db.dues.update(due.dueId, {
        status: 'paid',
        paidAt: new Date().toISOString(),
        syncStatus: 'pending_sync',
      });

      await addToSyncQueue('update', 'due', due.dueId, {
        status: 'paid',
      });
    } catch (error) {
      console.error('Failed to mark due as paid:', error);
      alert('Failed to update due');
    }
  };

  const handleCancelDue = async (dueId: string) => {
    try {
      await db.dues.update(dueId, {
        status: 'cancelled',
        syncStatus: 'pending_sync',
      });

      await addToSyncQueue('update', 'due', dueId, {
        status: 'cancelled',
      });
    } catch (error) {
      console.error('Failed to cancel due:', error);
      alert('Failed to cancel due');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'overdue':
        return 'bg-red-100 text-red-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getSyncStatusIcon = (syncStatus: string) => {
    switch (syncStatus) {
      case 'synced':
        return '✓';
      case 'pending_sync':
        return '↻';
      case 'offline_created':
        return '○';
      default:
        return '?';
    }
  };

  const isOverdue = (dueDate: string, status: string) => {
    if (status !== 'pending') return false;
    return new Date(dueDate) < new Date();
  };

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-4 border-b">
        <h2 className="text-xl font-semibold">Dues</h2>
        <p className="text-sm text-gray-500 mt-1">
          Track payment dues and their status
        </p>
      </div>

      {!dues || dues.length === 0 ? (
        <div className="p-8 text-center text-gray-500">
          No dues found. Dues are automatically created from pending invoices.
        </div>
      ) : (
        <div className="divide-y">
          {dues.map((due) => {
            const overdue = isOverdue(due.dueDate, due.status);
            const displayStatus = overdue ? 'overdue' : due.status;

            return (
              <div
                key={due.dueId}
                className={`p-4 hover:bg-gray-50 transition-colors ${
                  overdue ? 'bg-red-50' : ''
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {due.amount} {due.currency}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                          displayStatus
                        )}`}
                      >
                        {displayStatus}
                      </span>
                      <span
                        className="text-xs text-gray-500"
                        title={`Sync: ${due.syncStatus}`}
                      >
                        {getSyncStatusIcon(due.syncStatus)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">{due.description}</p>
                    <div className="flex gap-4 text-xs text-gray-400">
                      <span>
                        Due: {new Date(due.dueDate).toLocaleDateString()}
                      </span>
                      <span>
                        Created: {new Date(due.createdAt).toLocaleDateString()}
                      </span>
                      {due.paidAt && (
                        <span>
                          Paid: {new Date(due.paidAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    {(due.status === 'pending' || overdue) && (
                      <>
                        <button
                          onClick={() => handleMarkAsPaid(due)}
                          className="px-3 py-1 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors"
                        >
                          Mark Paid
                        </button>
                        <button
                          onClick={() => handleCancelDue(due.dueId)}
                          className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
