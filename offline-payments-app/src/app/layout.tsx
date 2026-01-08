'use client';

import { useEffect } from 'react';
import './globals.css';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import OfflineIndicator from '@/components/OfflineIndicator';
import { registerServiceWorker } from '@/lib/service-worker';
import { initializeOnlineStatusListener } from '@/lib/sync-manager';
import { initializeSettings } from '@/lib/db';
import { startDailyBackup } from '@/lib/backup';

function Navigation() {
  const pathname = usePathname();

  const navItems = [
    { href: '/', label: 'Dashboard' },
    { href: '/payments', label: 'Payments' },
    { href: '/dues', label: 'Dues' },
    { href: '/backups', label: 'Backups' },
    { href: '/settings', label: 'Settings' },
  ];

  return (
    <nav className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <span className="text-xl font-bold text-gray-900">
              Offline Payments
            </span>
          </div>
          <div className="flex space-x-4">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  pathname === item.href
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    const init = async () => {
      await initializeSettings();
      await registerServiceWorker();
      initializeOnlineStatusListener();
      startDailyBackup();
    };
    init();
  }, []);

  return (
    <html lang="en">
      <head>
        <title>Offline Payments</title>
        <meta name="description" content="Offline-capable payments and dues management" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#3b82f6" />
      </head>
      <body className="min-h-screen bg-gray-50">
        <OfflineIndicator />
        <Navigation />
        <main className="max-w-7xl mx-auto px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
