import React, { useEffect, useState } from 'react';
import { Key, Shield, Trash2, X } from 'lucide-react';
import type { ProviderId } from '../types';
import {
  clearSessionByokConfig,
  getDefaultModelForProvider,
  loadSelectedModelPref,
  loadSessionByokConfig,
  PROVIDER_MODEL_PRESETS,
} from '../services/apiClient';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedProvider: ProviderId;
  selectedModel: string;
  onSelectProvider: (p: ProviderId) => void;
  onSelectModel: (model: string) => void;
  onSaveCustomKey: (provider: ProviderId, apiKey: string, baseUrl?: string, model?: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  selectedProvider,
  selectedModel,
  onSelectProvider,
  onSelectModel,
  onSaveCustomKey,
}) => {
  const [provider, setProvider] = useState<ProviderId>(selectedProvider);
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState(selectedModel);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const existing = loadSessionByokConfig();
    if (existing) {
      setProvider(existing.provider);
      setApiKey(existing.apiKey);
      setBaseUrl(existing.baseUrl || '');
      setModel(existing.model || loadSelectedModelPref(existing.provider));
    } else {
      setProvider(selectedProvider);
      setApiKey('');
      setBaseUrl('');
      setModel(selectedModel || loadSelectedModelPref(selectedProvider));
    }
  }, [isOpen, selectedProvider, selectedModel]);

  if (!isOpen) return null;

  const presets = PROVIDER_MODEL_PRESETS[provider] || [];
  const isPresetModel = presets.some((p) => p.id === model);

  const handleProviderChange = (nextProvider: ProviderId) => {
    setProvider(nextProvider);
    setModel(loadSelectedModelPref(nextProvider) || getDefaultModelForProvider(nextProvider));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedModel = model.trim() || getDefaultModelForProvider(provider);
    onSelectProvider(provider);
    onSelectModel(trimmedModel);
    onSaveCustomKey(provider, apiKey.trim(), baseUrl.trim(), trimmedModel);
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
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-lg w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Provider, Model &amp; API Key Settings (BYOK)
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
              onChange={(e) => handleProviderChange(e.target.value as ProviderId)}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="gemini">Google Gemini (AI Studio)</option>
              <option value="openrouter">OpenRouter</option>
              <option value="custom">Custom OpenAI-Compatible API</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Select Model
            </label>
            {presets.length > 0 && (
              <select
                value={isPresetModel ? model : '__custom__'}
                onChange={(e) => {
                  const val = e.target.value;
                  setModel(val === '__custom__' ? '' : val);
                }}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} ({preset.id})
                  </option>
                ))}
                <option value="__custom__">Custom model ID / slug...</option>
              </select>
            )}
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={
                provider === 'gemini'
                  ? 'e.g., gemini-2.5-flash'
                  : provider === 'openrouter'
                  ? 'e.g., openrouter/free or google/gemma-3-27b-it'
                  : 'e.g., llama-3.3-70b-versatile'
              }
              className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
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
              placeholder="Enter your API key..."
              className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Stored locally in your browser so it persists across reloads and automatically powers AI requests whenever server Secrets are unset.
            </p>
          </div>

          {provider === 'custom' && (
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
          )}

          <div className="flex items-center gap-2 p-3 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Knowledge Base matches always resolve locally first. Choose any provider &amp; model without hardcoding.</span>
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
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
