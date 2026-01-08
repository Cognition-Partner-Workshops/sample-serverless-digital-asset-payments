'use client';

import { useEffect, useState } from 'react';
import {
  getOnlineStatus,
  addOnlineStatusListener,
} from '@/lib/sync-manager';

export default function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(true);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    setIsOnline(getOnlineStatus());

    const unsubscribe = addOnlineStatusListener((online) => {
      setIsOnline(online);
      if (!online) {
        setShowBanner(true);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (isOnline && showBanner) {
      const timer = setTimeout(() => setShowBanner(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, showBanner]);

  if (!showBanner && isOnline) {
    return null;
  }

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-50 px-4 py-2 text-center text-sm font-medium transition-all duration-300 ${
        isOnline
          ? 'bg-green-500 text-white'
          : 'bg-yellow-500 text-yellow-900'
      }`}
    >
      {isOnline ? (
        <span>Back online - syncing data...</span>
      ) : (
        <span>
          You are offline. Changes will be saved locally and synced when
          connection is restored.
        </span>
      )}
    </div>
  );
}
