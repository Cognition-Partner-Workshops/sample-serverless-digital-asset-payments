'use client';

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { createOfflinePaymentToken } from '@/lib/offline-token';
import { addToSyncQueue, getOnlineStatus } from '@/lib/sync-manager';
import type { Invoice } from '@/types';

export default function PaymentsList() {
  const [isCreating, setIsCreating] = useState(false);
  const [newPayment, setNewPayment] = useState({
    currency: 'ETH' as 'ETH' | 'ERC20',
    amount: '',
    tokenAddress: '',
    tokenSymbol: 'ETH',
    decimals: 18,
  });

  const invoices = useLiveQuery(() =>
    db.invoices.orderBy('createdAt').reverse().toArray()
  );

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);

    try {
      const tempInvoiceId = `offline-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      const invoice: Invoice = {
        invoiceId: tempInvoiceId,
        address: `0x${Array(40).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('')}`,
        path: `m/44'/60'/0'/0/${Date.now()}`,
        currency: newPayment.currency,
        tokenAddress:
          newPayment.currency === 'ERC20' ? newPayment.tokenAddress : null,
        tokenSymbol: newPayment.tokenSymbol,
        amount: newPayment.amount,
        decimals: newPayment.decimals,
        status: 'pending',
        createdAt: new Date().toISOString(),
        syncStatus: getOnlineStatus() ? 'pending_sync' : 'offline_created',
      };

      await db.invoices.add(invoice);

      await addToSyncQueue('create', 'invoice', tempInvoiceId, {
        currency: newPayment.currency,
        amount: newPayment.amount,
        tokenAddress: newPayment.tokenAddress || undefined,
        tokenSymbol: newPayment.tokenSymbol,
        decimals: newPayment.decimals,
      });

      setNewPayment({
        currency: 'ETH',
        amount: '',
        tokenAddress: '',
        tokenSymbol: 'ETH',
        decimals: 18,
      });
    } catch (error) {
      console.error('Failed to create payment:', error);
      alert('Failed to create payment');
    } finally {
      setIsCreating(false);
    }
  };

  const handleGenerateToken = async (invoice: Invoice) => {
    try {
      const token = await createOfflinePaymentToken(invoice);
      alert(`Offline payment token generated: ${token.tokenId}`);
    } catch (error) {
      console.error('Failed to generate token:', error);
      alert('Failed to generate offline payment token');
    }
  };

  const handleCancelPayment = async (invoiceId: string) => {
    try {
      await db.invoices.update(invoiceId, {
        status: 'cancelled',
        updatedAt: new Date().toISOString(),
        syncStatus: 'pending_sync',
      });

      await addToSyncQueue('update', 'invoice', invoiceId, {
        status: 'cancelled',
      });
    } catch (error) {
      console.error('Failed to cancel payment:', error);
      alert('Failed to cancel payment');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'swept':
        return 'bg-blue-100 text-blue-800';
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

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Create New Payment</h2>
        <form onSubmit={handleCreatePayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Currency
              </label>
              <select
                value={newPayment.currency}
                onChange={(e) =>
                  setNewPayment({
                    ...newPayment,
                    currency: e.target.value as 'ETH' | 'ERC20',
                    tokenSymbol: e.target.value === 'ETH' ? 'ETH' : 'USDC',
                    decimals: e.target.value === 'ETH' ? 18 : 6,
                  })
                }
                className="w-full border rounded-md px-3 py-2"
              >
                <option value="ETH">ETH</option>
                <option value="ERC20">ERC20 Token</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Amount
              </label>
              <input
                type="text"
                value={newPayment.amount}
                onChange={(e) =>
                  setNewPayment({ ...newPayment, amount: e.target.value })
                }
                placeholder="0.01"
                className="w-full border rounded-md px-3 py-2"
                required
              />
            </div>
          </div>

          {newPayment.currency === 'ERC20' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Token Address
                </label>
                <input
                  type="text"
                  value={newPayment.tokenAddress}
                  onChange={(e) =>
                    setNewPayment({
                      ...newPayment,
                      tokenAddress: e.target.value,
                    })
                  }
                  placeholder="0x..."
                  className="w-full border rounded-md px-3 py-2"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Token Symbol
                </label>
                <input
                  type="text"
                  value={newPayment.tokenSymbol}
                  onChange={(e) =>
                    setNewPayment({
                      ...newPayment,
                      tokenSymbol: e.target.value,
                    })
                  }
                  placeholder="USDC"
                  className="w-full border rounded-md px-3 py-2"
                  required
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isCreating}
            className={`w-full py-2 px-4 rounded font-medium transition-colors ${
              isCreating
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isCreating ? 'Creating...' : 'Create Payment'}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-4 border-b">
          <h2 className="text-xl font-semibold">Payments</h2>
        </div>

        {!invoices || invoices.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No payments yet. Create one above.
          </div>
        ) : (
          <div className="divide-y">
            {invoices.map((invoice) => (
              <div
                key={invoice.invoiceId}
                className="p-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">
                        {invoice.amount} {invoice.tokenSymbol}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                          invoice.status
                        )}`}
                      >
                        {invoice.status}
                      </span>
                      <span
                        className="text-xs text-gray-500"
                        title={`Sync: ${invoice.syncStatus}`}
                      >
                        {getSyncStatusIcon(invoice.syncStatus)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 font-mono truncate max-w-md">
                      {invoice.address}
                    </p>
                    <p className="text-xs text-gray-400">
                      Created: {new Date(invoice.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    {invoice.status === 'pending' && (
                      <>
                        <button
                          onClick={() => handleGenerateToken(invoice)}
                          className="px-3 py-1 text-sm bg-purple-100 text-purple-700 rounded hover:bg-purple-200 transition-colors"
                        >
                          Generate Token
                        </button>
                        <button
                          onClick={() => handleCancelPayment(invoice.invoiceId)}
                          className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors"
                        >
                          Cancel
                        </button>
                      </>
                    )}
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
