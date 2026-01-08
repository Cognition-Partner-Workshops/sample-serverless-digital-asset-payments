'use client';

import { useEffect, useState } from 'react';
import { getSettings, updateSettings, initializeSettings } from '@/lib/db';
import type { AppSettings } from '@/types';

export default function Settings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      await initializeSettings();
      const s = await getSettings();
      setSettings(s || null);
    };
    loadSettings();
  }, []);

  const handleSave = async () => {
    if (!settings) return;

    setIsSaving(true);
    setMessage(null);

    try {
      await updateSettings({
        apiUrl: settings.apiUrl,
        apiKey: settings.apiKey,
        autoBackupEnabled: settings.autoBackupEnabled,
        backupRetentionDays: settings.backupRetentionDays,
        syncIntervalMs: settings.syncIntervalMs,
      });
      setMessage({ type: 'success', text: 'Settings saved successfully' });
    } catch (error) {
      console.error('Failed to save settings:', error);
      setMessage({ type: 'error', text: 'Failed to save settings' });
    } finally {
      setIsSaving(false);
    }
  };

  if (!settings) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-500">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-semibold mb-6">Settings</h2>

      {message && (
        <div
          className={`mb-4 p-3 rounded ${
            message.type === 'success'
              ? 'bg-green-100 text-green-700'
              : 'bg-red-100 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-medium mb-3">API Configuration</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                API URL
              </label>
              <input
                type="text"
                value={settings.apiUrl}
                onChange={(e) =>
                  setSettings({ ...settings, apiUrl: e.target.value })
                }
                placeholder="https://your-api-gateway-url.amazonaws.com/prod/"
                className="w-full border rounded-md px-3 py-2"
              />
              <p className="text-xs text-gray-500 mt-1">
                The base URL of your deployed API Gateway
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                API Key
              </label>
              <input
                type="password"
                value={settings.apiKey}
                onChange={(e) =>
                  setSettings({ ...settings, apiKey: e.target.value })
                }
                placeholder="Your API key"
                className="w-full border rounded-md px-3 py-2"
              />
              <p className="text-xs text-gray-500 mt-1">
                The API key from your AWS API Gateway
              </p>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-medium mb-3">Backup Settings</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-gray-700">
                  Automatic Daily Backup
                </label>
                <p className="text-xs text-gray-500">
                  Automatically create backups every 24 hours
                </p>
              </div>
              <button
                onClick={() =>
                  setSettings({
                    ...settings,
                    autoBackupEnabled: !settings.autoBackupEnabled,
                  })
                }
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  settings.autoBackupEnabled ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.autoBackupEnabled
                      ? 'translate-x-6'
                      : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Backup Retention (days)
              </label>
              <input
                type="number"
                min="1"
                max="365"
                value={settings.backupRetentionDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    backupRetentionDays: parseInt(e.target.value, 10) || 7,
                  })
                }
                className="w-full border rounded-md px-3 py-2"
              />
              <p className="text-xs text-gray-500 mt-1">
                Backups older than this will be automatically deleted
              </p>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-medium mb-3">Sync Settings</h3>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Sync Interval (seconds)
            </label>
            <input
              type="number"
              min="10"
              max="3600"
              value={settings.syncIntervalMs / 1000}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  syncIntervalMs: (parseInt(e.target.value, 10) || 30) * 1000,
                })
              }
              className="w-full border rounded-md px-3 py-2"
            />
            <p className="text-xs text-gray-500 mt-1">
              How often to check for sync when online (10-3600 seconds)
            </p>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving}
          className={`w-full py-2 px-4 rounded font-medium transition-colors ${
            isSaving
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {isSaving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
}
