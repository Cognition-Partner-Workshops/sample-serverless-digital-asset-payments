'use client';

import Settings from '@/components/Settings';

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 mt-1">
          Configure API connection, backup preferences, and sync settings.
        </p>
      </div>

      <Settings />
    </div>
  );
}
