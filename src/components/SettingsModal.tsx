import React, { useEffect, useState } from 'react';
import { Key, Shield, Trash2, X } from 'lucide-react';
import type { ProviderId } from '../types';
import { clearSessionByokConfig, loadSessionByokConfig } from '../services/apiClient';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedProvider: ProviderId;
  onSelectProvider: (p: ProviderId) => void;
  onSaveCustomKey: (provider: ProviderId, apiKey: string, baseUrl?: string, model?: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  selectedProvider,
  onSelectProvider,
  onSaveCustomKey,
}) => {
  const [provider, setProvider] = useState<ProviderId>(selectedProvider);
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const existing = loadSessionByokConfig();
    if (existing) {
      setProvider(existing.provider);
      setApiKey(existing.apiKey);
      setBaseUrl(existing.baseUrl || '');
      setModel(existing.model || '');
    } else {
      setProvider(selectedProvider);
      setApiKey('');
      setBaseUrl('');
      setModel('');
    }
  }, [isOpen, selectedProvider]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSelectProvider(provider);
    onSaveCustomKey(provider, apiKey.trim(), baseUrl.trim(), model.trim());
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 900);
  };

  const handleClear = () => {
    clearSessionByokConfig();
    setApiKey('');
    setBaseUrl('');
    setModel('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-lg w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Provider &amp; API Key Settings (BYOK)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Select AI Provider
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as ProviderId)}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="gemini">Gemini Free Tier (gemini-4-hydrogen)</option>
              <option value="openrouter">OpenRouter (Bring Your Own Key)</option>
              <option value="custom">Custom OpenAI-Compatible API</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                API Key ({provider === 'openrouter' ? 'OpenRouter Key' : provider === 'custom' ? 'Custom API Key' : 'Gemini Key'})
              </label>
              {apiKey && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600"
                >
                  <Trash2 className="w-3 h-3" /> Clear key
                </button>
              )}
            </div>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Paste your API key for this browser session..."
              className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Held only in this browser tab&apos;s sessionStorage for direct BYOK requests on static hosting; never committed or logged.
            </p>
          </div>

          {provider === 'custom' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Custom Base URL (HTTPS only)
                </label>
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.groq.com/openai/v1"
                  className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Model Name
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="e.g., llama-3.3-70b-versatile"
                  className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </>
          )}

          <div className="flex items-center gap-2 p-3 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Knowledge Base matches always resolve locally first. BYOK keys enable live AI fallback when hosted statically.</span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            {savedSuccess && (
              <span className="text-xs font-medium text-emerald-600">Saved successfully!</span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white"
            >
              Save Key &amp; Provider
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
