'use client';

import PaymentsList from '@/components/PaymentsList';

export default function PaymentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
        <p className="text-gray-500 mt-1">
          Create and manage payment invoices. Works offline with automatic sync.
        </p>
      </div>

      <PaymentsList />
    </div>
  );
}
