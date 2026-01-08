'use client';

import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import Link from 'next/link';
import { db } from '@/lib/db';
import SyncStatus from '@/components/SyncStatus';
import { getBackupStats } from '@/lib/backup';

export default function Dashboard() {
  const [backupStats, setBackupStats] = useState<{
    totalBackups: number;
    lastBackupAt: string | null;
  } | null>(null);

  const invoiceStats = useLiveQuery(async () => {
    const total = await db.invoices.count();
    const pending = await db.invoices.where('status').equals('pending').count();
    const paid = await db.invoices.where('status').equals('paid').count();
    const swept = await db.invoices.where('status').equals('swept').count();
    return { total, pending, paid, swept };
  });

  const dueStats = useLiveQuery(async () => {
    const total = await db.dues.count();
    const pending = await db.dues.where('status').equals('pending').count();
    const paid = await db.dues.where('status').equals('paid').count();
    const overdue = await db.dues
      .where('status')
      .equals('pending')
      .filter((due) => new Date(due.dueDate) < new Date())
      .count();
    return { total, pending, paid, overdue };
  });

  const tokenStats = useLiveQuery(async () => {
    const total = await db.paymentTokens.count();
    const pending = await db.paymentTokens
      .where('status')
      .equals('pending')
      .count();
    const processed = await db.paymentTokens
      .where('status')
      .equals('processed')
      .count();
    return { total, pending, processed };
  });

  useEffect(() => {
    getBackupStats().then(setBackupStats);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">
          Overview of your offline payments and dues
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/payments"
          className="bg-white rounded-lg shadow p-6 hover:shadow-md transition-shadow"
        >
          <h3 className="text-sm font-medium text-gray-500">Total Payments</h3>
          <p className="text-3xl font-bold text-gray-900 mt-2">
            {invoiceStats?.total || 0}
          </p>
          <div className="mt-2 text-sm">
            <span className="text-yellow-600">
              {invoiceStats?.pending || 0} pending
            </span>
            {' · '}
            <span className="text-green-600">
              {invoiceStats?.paid || 0} paid
            </span>
          </div>
        </Link>

        <Link
          href="/dues"
          className="bg-white rounded-lg shadow p-6 hover:shadow-md transition-shadow"
        >
          <h3 className="text-sm font-medium text-gray-500">Total Dues</h3>
          <p className="text-3xl font-bold text-gray-900 mt-2">
            {dueStats?.total || 0}
          </p>
          <div className="mt-2 text-sm">
            <span className="text-yellow-600">
              {dueStats?.pending || 0} pending
            </span>
            {dueStats?.overdue ? (
              <>
                {' · '}
                <span className="text-red-600">{dueStats.overdue} overdue</span>
              </>
            ) : null}
          </div>
        </Link>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-sm font-medium text-gray-500">Offline Tokens</h3>
          <p className="text-3xl font-bold text-gray-900 mt-2">
            {tokenStats?.total || 0}
          </p>
          <div className="mt-2 text-sm">
            <span className="text-purple-600">
              {tokenStats?.pending || 0} pending
            </span>
            {' · '}
            <span className="text-green-600">
              {tokenStats?.processed || 0} processed
            </span>
          </div>
        </div>

        <Link
          href="/backups"
          className="bg-white rounded-lg shadow p-6 hover:shadow-md transition-shadow"
        >
          <h3 className="text-sm font-medium text-gray-500">Backups</h3>
          <p className="text-3xl font-bold text-gray-900 mt-2">
            {backupStats?.totalBackups || 0}
          </p>
          <div className="mt-2 text-sm text-gray-500">
            Last:{' '}
            {backupStats?.lastBackupAt
              ? new Date(backupStats.lastBackupAt).toLocaleDateString()
              : 'Never'}
          </div>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-4">
              <Link
                href="/payments"
                className="p-4 bg-blue-50 rounded-lg text-center hover:bg-blue-100 transition-colors"
              >
                <span className="text-2xl">💳</span>
                <p className="mt-2 font-medium text-blue-700">New Payment</p>
              </Link>
              <Link
                href="/backups"
                className="p-4 bg-green-50 rounded-lg text-center hover:bg-green-100 transition-colors"
              >
                <span className="text-2xl">💾</span>
                <p className="mt-2 font-medium text-green-700">Create Backup</p>
              </Link>
              <Link
                href="/dues"
                className="p-4 bg-yellow-50 rounded-lg text-center hover:bg-yellow-100 transition-colors"
              >
                <span className="text-2xl">📋</span>
                <p className="mt-2 font-medium text-yellow-700">View Dues</p>
              </Link>
              <Link
                href="/settings"
                className="p-4 bg-gray-50 rounded-lg text-center hover:bg-gray-100 transition-colors"
              >
                <span className="text-2xl">⚙️</span>
                <p className="mt-2 font-medium text-gray-700">Settings</p>
              </Link>
            </div>
          </div>
        </div>

        <div>
          <SyncStatus />
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Offline Capability</h2>
        <div className="prose prose-sm text-gray-600">
          <p>
            This application works offline. When you lose internet connection:
          </p>
          <ul className="mt-2 space-y-1">
            <li>All data is stored locally in your browser</li>
            <li>You can create payments and generate offline tokens</li>
            <li>Changes are automatically synced when you reconnect</li>
            <li>Daily backups protect your data</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
