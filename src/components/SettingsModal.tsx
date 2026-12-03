import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Key, RefreshCw, Shield, Trash2, X } from 'lucide-react';
import type { ProviderId } from '../types';
import {
  clearSessionByokConfig,
  fetchLiveFreeModels,
  getDefaultModelForProvider,
  loadSelectedModelPref,
  loadSessionByokConfig,
  PROVIDER_MODEL_PRESETS,
  verifyProviderConnection,
  type ModelOption,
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
  const [liveModels, setLiveModels] = useState<ModelOption[]>(() =>
    PROVIDER_MODEL_PRESETS[selectedProvider] || []
  );
  const [isRefreshingModels, setIsRefreshingModels] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadModelsForProvider = useCallback(
    async (targetProvider: ProviderId, keyHint?: string, forceRefresh = false) => {
      if (targetProvider === 'custom') {
        setLiveModels([]);
        return;
      }
      setIsRefreshingModels(true);
      try {
        const list = await fetchLiveFreeModels(targetProvider, keyHint, forceRefresh);
        setLiveModels(list);
        setModel((curr) => {
          if (list.some((m) => m.id === curr)) return curr;
          return list[0]?.id || getDefaultModelForProvider(targetProvider);
        });
      } finally {
        setIsRefreshingModels(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!isOpen) return;
    const existing = loadSessionByokConfig();
    const initProvider = existing?.provider || selectedProvider;
    const initKey = existing?.apiKey || '';
    setProvider(initProvider);
    setApiKey(initKey);
    setBaseUrl(existing?.baseUrl || '');
    setModel(existing?.model || selectedModel || loadSelectedModelPref(initProvider));
    setIsVerifying(false);
    setConnectionStatus(null);
    void loadModelsForProvider(initProvider, initKey, true);
  }, [isOpen, selectedProvider, selectedModel, loadModelsForProvider]);

  if (!isOpen) return null;

  const handleProviderChange = (nextProvider: ProviderId) => {
    setProvider(nextProvider);
    setConnectionStatus(null);
    const savedModel = loadSelectedModelPref(nextProvider) || getDefaultModelForProvider(nextProvider);
    setModel(savedModel);
    void loadModelsForProvider(nextProvider, apiKey, false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKey = apiKey.trim();
    const trimmedBaseUrl = baseUrl.trim();
    const resolvedModel =
      provider === 'custom'
        ? model.trim()
        : liveModels.some((m) => m.id === model)
        ? model
        : liveModels[0]?.id || getDefaultModelForProvider(provider);

    if (!trimmedKey) {
      onSelectProvider(provider);
      onSelectModel(resolvedModel);
      onSaveCustomKey(provider, '', trimmedBaseUrl, resolvedModel);
      setConnectionStatus({
        type: 'success',
        text: 'Preferences saved (no client key set; server Secrets will be used if configured).',
      });
      setTimeout(() => {
        setConnectionStatus(null);
        onClose();
      }, 900);
      return;
    }

    setIsVerifying(true);
    setConnectionStatus(null);
    try {
      const check = await verifyProviderConnection({
        provider,
        apiKey: trimmedKey,
        baseUrl: trimmedBaseUrl,
        model: resolvedModel,
      });

      if (!check.ok) {
        setConnectionStatus({
          type: 'error',
          text: check.message,
        });
        return;
      }

      const finalModel = check.resolvedModel || resolvedModel;
      if (finalModel !== model) {
        setModel(finalModel);
      }

      onSelectProvider(provider);
      onSelectModel(finalModel);
      onSaveCustomKey(provider, trimmedKey, trimmedBaseUrl, finalModel);
      setConnectionStatus({
        type: 'success',
        text: check.message,
      });
      setTimeout(() => {
        setConnectionStatus(null);
        onClose();
      }, 900);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleClear = () => {
    clearSessionByokConfig();
    setApiKey('');
    setBaseUrl('');
    setConnectionStatus(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-lg w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-blue-700 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              AI Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close AI settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              AI Provider
            </label>
            <select
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as ProviderId)}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="gemini">Google Gemini (Free Tier)</option>
              <option value="openrouter">OpenRouter (Free Models Only)</option>
              <option value="custom">Custom OpenAI-Compatible API</option>
            </select>
          </div>

          {provider === 'custom' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Model Name
                </label>
                <input
                  type="text"
                  required
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="e.g., llama-3.3-70b-versatile"
                  className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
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
            </>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Free Model ({liveModels.length} available)
                </label>
                <button
                  type="button"
                  onClick={() => void loadModelsForProvider(provider, apiKey, true)}
                  disabled={isRefreshingModels}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshingModels ? 'animate-spin' : ''}`} />
                  {isRefreshingModels ? 'Updating...' : 'Refresh Free Models'}
                </button>
              </div>
              <select
                value={liveModels.some((m) => m.id === model) ? model : liveModels[0]?.id || ''}
                onChange={(e) => setModel(e.target.value)}
                aria-label="Select free AI model"
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {liveModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500">
                Auto-filtered to verified free-tier models only (paid models are excluded).
              </p>
            </div>
          )}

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
              onChange={(e) => {
                setApiKey(e.target.value);
                setConnectionStatus(null);
              }}
              placeholder="Enter your API key..."
              className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Stored locally in your browser so it persists across reloads and automatically powers AI requests whenever server Secrets are unset.
            </p>
          </div>

          {connectionStatus && (
            <div
              role="status"
              className={`flex items-start gap-2 p-3 rounded border text-xs ${
                connectionStatus.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
              }`}
            >
              {connectionStatus.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{connectionStatus.text}</span>
            </div>
          )}

          <div className="flex items-center gap-2 p-3 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Knowledge Base matches always resolve locally first before invoking any AI model.</span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isVerifying}
              className="px-4 py-2 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isVerifying}
              className="px-4 py-2 text-sm font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-60"
            >
              {isVerifying ? 'Testing connection...' : 'Save AI Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
