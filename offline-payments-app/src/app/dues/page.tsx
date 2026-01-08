'use client';

import { useEffect } from 'react';
import DuesList from '@/components/DuesList';
import { syncDuesFromInvoices } from '@/lib/sync-manager';

export default function DuesPage() {
  useEffect(() => {
    syncDuesFromInvoices();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dues</h1>
        <p className="text-gray-500 mt-1">
          Track payment dues and their status. Dues are automatically created from pending invoices.
        </p>
      </div>

      <DuesList />
    </div>
  );
}
