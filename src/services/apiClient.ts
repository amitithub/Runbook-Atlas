import type { ConfidenceScore, EnvironmentScope, ProviderId, ProviderStatus, Runbook } from '../types';
import {
  buildMindMapFromRunbook,
  isPublicSafeHttpsUrl,
  normalizeConfidenceScore,
  sanitizeHelpLinks,
  sanitizeMermaidCode,
} from '../utils/runbookUtils';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const BYOK_STORAGE_KEY = 'runbook_atlas_byok_v1';
const BYOK_SESSION_KEY = 'runbook_atlas_byok_session_v1';
const MODEL_PREF_STORAGE_KEY = 'runbook_atlas_selected_model_v1';
const FREE_MODELS_CACHE_KEY = 'runbook_atlas_free_models_cache_v1';
const FREE_MODELS_CACHE_TTL_MS = 10 * 60 * 1000;

export interface ModelOption {
  id: string;
  label: string;
}

export const PROVIDER_MODEL_PRESETS: Record<ProviderId, ModelOption[]> = {
  gemini: [
    { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite (Free Tier · Ultra-Fast)' },
    { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (Free Tier)' },
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Free Tier)' },
    { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (Free Tier)' },
  ],
  openrouter: [
    { id: 'openrouter/free', label: 'OpenRouter Free Auto-Router (Fastest Free)' },
  ],
  custom: [],
};

export function filterFreeOpenRouterModels(
  rawModels: Array<{
    id?: string;
    name?: string;
    pricing?: { prompt?: string | number; completion?: string | number; request?: string | number };
    architecture?: { output_modalities?: string[]; modality?: string };
  }>
): ModelOption[] {
  const freeTextModels = rawModels
    .filter((m) => {
      const id = (m.id || '').trim();
      if (!id || id.startsWith('~') || id.includes('lyria')) return false;
      const promptCost = Number(m.pricing?.prompt);
      const completionCost = Number(m.pricing?.completion);
      const reqCost = m.pricing?.request !== undefined ? Number(m.pricing.request) : 0;
      if (
        !Number.isFinite(promptCost) ||
        !Number.isFinite(completionCost) ||
        promptCost !== 0 ||
        completionCost !== 0 ||
        (Number.isFinite(reqCost) && reqCost !== 0)
      ) {
        return false;
      }
      const outMods = m.architecture?.output_modalities;
      if (Array.isArray(outMods) && outMods.length > 0 && !outMods.includes('text')) {
        return false;
      }
      return true;
    })
    .map((m) => ({
      id: m.id!.trim(),
      label: m.id === 'openrouter/free'
        ? 'OpenRouter Free Auto-Router (Fastest Free)'
        : (m.name || m.id!).trim(),
    }));

  // Put openrouter/free first, then fast lightweight/flash/gemma models
  freeTextModels.sort((a, b) => {
    if (a.id === 'openrouter/free') return -1;
    if (b.id === 'openrouter/free') return 1;
    const scoreFast = (id: string) =>
      /flash|lightning|nano|1\.7b|4b|gemma/i.test(id) ? 0 : /550b|ultra/i.test(id) ? 2 : 1;
    const diff = scoreFast(a.id) - scoreFast(b.id);
    return diff !== 0 ? diff : a.label.localeCompare(b.label);
  });

  if (!freeTextModels.some((m) => m.id === 'openrouter/free')) {
    freeTextModels.unshift(PROVIDER_MODEL_PRESETS.openrouter[0]);
  }
  return freeTextModels;
}

export async function fetchLiveFreeModels(
  provider: ProviderId,
  apiKey?: string,
  forceRefresh = false
): Promise<ModelOption[]> {
  if (provider === 'custom') return [];

  if (!forceRefresh && typeof localStorage !== 'undefined') {
    try {
      const cachedRaw = localStorage.getItem(`${FREE_MODELS_CACHE_KEY}_${provider}`);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as { fetchedAt: number; models: ModelOption[] };
        if (
          Array.isArray(cached.models) &&
          cached.models.length > 0 &&
          Date.now() - cached.fetchedAt < FREE_MODELS_CACHE_TTL_MS
        ) {
          return cached.models;
        }
      }
    } catch {
      // Ignore corrupt cache
    }
  }

  try {
    if (provider === 'openrouter') {
      const res = await fetch('https://openrouter.ai/api/v1/models');
      if (!res.ok) return PROVIDER_MODEL_PRESETS.openrouter;
      const json = (await res.json()) as {
        data?: Array<{
          id?: string;
          name?: string;
          pricing?: { prompt?: string; completion?: string; request?: string };
          architecture?: { output_modalities?: string[]; modality?: string };
        }>;
      };
      const filtered = filterFreeOpenRouterModels(json.data || []);
      if (typeof localStorage !== 'undefined' && filtered.length > 0) {
        localStorage.setItem(
          `${FREE_MODELS_CACHE_KEY}_openrouter`,
          JSON.stringify({ fetchedAt: Date.now(), models: filtered })
        );
      }
      return filtered.length > 0 ? filtered : PROVIDER_MODEL_PRESETS.openrouter;
    }

    if (provider === 'gemini') {
      const key = apiKey?.trim() || loadSessionByokConfig()?.apiKey?.trim();
      if (!key) return PROVIDER_MODEL_PRESETS.gemini;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`
      );
      if (!res.ok) return PROVIDER_MODEL_PRESETS.gemini;
      const json = (await res.json()) as {
        models?: Array<{
          name?: string;
          displayName?: string;
          supportedGenerationMethods?: string[];
        }>;
      };
      const freeGemini = (json.models || [])
        .filter((m) => {
          const id = (m.name || '').replace(/^models\//, '');
          const methods = m.supportedGenerationMethods || [];
          if (!id || !methods.includes('generateContent')) return false;
          // Keep free-tier Flash / Flash-Lite / Gemma text models; exclude paid Pro/Ultra/Hydrogen/media models
          const isFreeCandidate = /gemini-.*flash|gemma-.*it/i.test(id);
          const isExcluded = /pro|ultra|hydrogen|image|imagen|veo|tts|audio|embedding|robotics|computer-use|exp/i.test(
            id
          );
          return isFreeCandidate && !isExcluded;
        })
        .map((m) => {
          const id = (m.name || '').replace(/^models\//, '');
          return { id, label: `${m.displayName || id} (Free Tier)` };
        });

      freeGemini.sort((a, b) => {
        const rank = (id: string) =>
          id === 'gemini-2.5-flash-lite'
            ? 0
            : id === 'gemini-2.0-flash'
            ? 1
            : id === 'gemini-2.5-flash'
            ? 2
            : 3;
        return rank(a.id) - rank(b.id);
      });

      const result = freeGemini.length > 0 ? freeGemini : PROVIDER_MODEL_PRESETS.gemini;
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          `${FREE_MODELS_CACHE_KEY}_gemini`,
          JSON.stringify({ fetchedAt: Date.now(), models: result })
        );
      }
      return result;
    }
  } catch {
    // Fall back to verified free defaults on offline/network errors
  }

  return PROVIDER_MODEL_PRESETS[provider];
}

export function getDefaultModelForProvider(provider: ProviderId): string {
  return PROVIDER_MODEL_PRESETS[provider][0]?.id || '';
}

export function loadSelectedModelPref(provider: ProviderId): string {
  try {
    const byok = loadSessionByokConfig();
    if (byok && byok.provider === provider && byok.model) {
      return byok.model;
    }
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(`${MODEL_PREF_STORAGE_KEY}_${provider}`);
      if (saved?.trim()) return saved.trim();
    }
  } catch {
    // Ignore storage restrictions
  }
  return getDefaultModelForProvider(provider);
}

export function saveSelectedModelPref(provider: ProviderId, model: string): void {
  try {
    const trimmed = model.trim();
    if (typeof localStorage !== 'undefined') {
      if (trimmed) {
        localStorage.setItem(`${MODEL_PREF_STORAGE_KEY}_${provider}`, trimmed);
      } else {
        localStorage.removeItem(`${MODEL_PREF_STORAGE_KEY}_${provider}`);
      }
    }
    const byok = loadSessionByokConfig();
    if (byok && byok.provider === provider) {
      saveSessionByokConfig({ ...byok, model: trimmed || undefined });
    }
  } catch {
    // Ignore storage restrictions
  }
}

export interface SessionByokConfig {
  provider: ProviderId;
  apiKey: string;
  baseUrl?: string;
  model?: string;
}

export class StaticBackendUnavailableError extends Error {
  readonly statusCode?: number;
  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'StaticBackendUnavailableError';
    this.statusCode = statusCode;
  }
}

export function loadSessionByokConfig(): SessionByokConfig | null {
  try {
    const raw =
      (typeof localStorage !== 'undefined' ? localStorage.getItem(BYOK_STORAGE_KEY) : null) ||
      (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(BYOK_SESSION_KEY) : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionByokConfig>;
    if (!parsed.apiKey?.trim() || !parsed.provider) return null;
    return {
      provider: parsed.provider,
      apiKey: parsed.apiKey.trim(),
      baseUrl: parsed.baseUrl?.trim(),
      model: parsed.model?.trim(),
    };
  } catch {
    return null;
  }
}

export function saveSessionByokConfig(config: SessionByokConfig): void {
  try {
    if (!config.apiKey.trim()) {
      clearSessionByokConfig();
      return;
    }
    const serialized = JSON.stringify({
      provider: config.provider,
      apiKey: config.apiKey.trim(),
      baseUrl: config.baseUrl?.trim() || undefined,
      model: config.model?.trim() || undefined,
    });
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BYOK_STORAGE_KEY, serialized);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(BYOK_SESSION_KEY, serialized);
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function clearSessionByokConfig(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(BYOK_STORAGE_KEY);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(BYOK_SESSION_KEY);
    }
  } catch {
    // Ignore
  }
}

function isStaticHostOrMissingEndpoint(status: number): boolean {
  return status === 404 || status === 405 || status === 501;
}

async function parseApiResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (isStaticHostOrMissingEndpoint(res.status)) {
      throw new StaticBackendUnavailableError(
        `Backend API endpoint unavailable on this host (HTTP ${res.status}).`,
        res.status
      );
    }
    const message =
      (data as { error?: string; details?: string[] })?.error ||
      `Request failed with HTTP ${res.status}`;
    const details = (data as { details?: string[] })?.details;
    throw new Error(details?.length ? `${message}: ${details.join('; ')}` : message);
  }
  return data as T;
}

function safeParseJson<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

const DIRECT_TIMEOUT_MS = 90_000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DIRECT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeoutError = new Error(
    `Request timed out after ${Math.round(timeoutMs / 1000)}s. Try a faster model or OpenRouter Free Auto-Router in AI Settings.`
  );
  const timer = setTimeout(() => {
    try {
      controller.abort(timeoutError);
    } catch {
      controller.abort();
    }
  }, timeoutMs);

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    const errObj = err as { name?: string; message?: string } | undefined;
    const isAbort =
      controller.signal.aborted ||
      errObj?.name === 'AbortError' ||
      (typeof errObj?.message === 'string' && /aborted without reason/i.test(errObj.message));
    if (isAbort) {
      throw timeoutError;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyProviderConnection(params: {
  provider: ProviderId;
  apiKey: string;
  baseUrl?: string;
  model?: string;
}): Promise<{ ok: boolean; message: string; resolvedModel?: string }> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    return { ok: false, message: 'Connection failed: API key is required.' };
  }

  try {
    if (params.provider === 'gemini') {
      const modelsRes = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
        { method: 'GET' },
        20_000
      );
      if (!modelsRes.ok) {
        const txt = await modelsRes.text().catch(() => '');
        return {
          ok: false,
          message: `Connection failed (${modelsRes.status}): ${txt.slice(0, 140) || 'Invalid Gemini API key.'}`,
        };
      }

      const candidates = Array.from(
        new Set(
          [
            params.model?.trim(),
            'gemini-2.5-flash-lite',
            'gemini-2.0-flash',
            'gemini-2.5-flash',
            'gemini-3.1-flash-lite',
          ].filter((m): m is string => Boolean(m))
        )
      );

      let lastStatus = 0;
      let lastDetail = '';
      for (const candidate of candidates) {
        const probeRes = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'OK' }] }],
              generationConfig: { maxOutputTokens: 4 },
            }),
          },
          20_000
        );
        if (probeRes.ok) {
          return {
            ok: true,
            message: `Connection successful (${candidate})`,
            resolvedModel: candidate,
          };
        }
        lastStatus = probeRes.status;
        lastDetail = await probeRes.text().catch(() => '');
        if (lastStatus === 401 || lastStatus === 403 || lastStatus === 400) {
          return {
            ok: false,
            message: `Connection failed (${lastStatus}): Invalid Gemini API key or access denied.`,
          };
        }
      }

      if (lastStatus === 402) {
        return {
          ok: false,
          message:
            'Connection failed (402): Prepayment credits depleted on this Google AI Studio project. Switch to OpenRouter (Free Models Only) or check AI Studio billing.',
        };
      }

      return {
        ok: false,
        message: `Connection failed (${lastStatus || 'error'}): ${lastDetail.slice(0, 140) || 'No working Gemini model available.'}`,
      };
    }

    if (params.provider === 'openrouter') {
      const res = await fetchWithTimeout(
        'https://openrouter.ai/api/v1/auth/key',
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${apiKey}` },
        },
        20_000
      );
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        return {
          ok: false,
          message: `Connection failed (${res.status}): ${txt.slice(0, 140) || 'Invalid OpenRouter API key.'}`,
        };
      }
      return {
        ok: true,
        message: 'Connection successful',
        resolvedModel: params.model?.trim() || 'openrouter/free',
      };
    }

    const baseUrl = (params.baseUrl || '').trim();
    if (!isPublicSafeHttpsUrl(baseUrl)) {
      return {
        ok: false,
        message: 'Connection failed: Custom Base URL must be a valid public HTTPS endpoint.',
      };
    }
    const customModel = params.model?.trim() || '';
    if (!customModel) {
      return {
        ok: false,
        message: 'Connection failed: Model name is required for Custom provider.',
      };
    }
    const res = await fetchWithTimeout(
      `${baseUrl.replace(/\/$/, '')}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: customModel,
          max_tokens: 4,
          messages: [{ role: 'user', content: 'OK' }],
        }),
      },
      20_000
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return {
        ok: false,
        message: `Connection failed (${res.status}): ${txt.slice(0, 140) || 'Authentication or endpoint check failed.'}`,
      };
    }
    return { ok: true, message: 'Connection successful', resolvedModel: customModel };
  } catch (err) {
    return {
      ok: false,
      message: `Connection failed: ${err instanceof Error ? err.message : 'Network error.'}`,
    };
  }
}

async function callDirectByok(params: {
  byok: SessionByokConfig;
  modelOverride?: string;
  systemInstruction: string;
  prompt: string;
}): Promise<{ text: string; modelUsed: string; usedFallback: boolean }> {
  const { byok, modelOverride, systemInstruction, prompt } = params;
  const preferredModel = modelOverride?.trim() || byok.model?.trim();

  if (byok.provider === 'gemini') {
    const candidates = Array.from(
      new Set(
        [
          preferredModel,
          'gemini-2.5-flash-lite',
          'gemini-2.0-flash',
          'gemini-2.5-flash',
          'gemini-3.1-flash-lite',
        ].filter((m): m is string => Boolean(m))
      )
    );

    const invokeGeminiRest = async (model: string): Promise<string> => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(byok.apiKey)}`;
      const res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        const err = new Error(
          `Gemini API error (${res.status}) on "${model}": ${errText.slice(0, 180)}`
        ) as Error & { status?: number };
        err.status = res.status;
        throw err;
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) throw new Error('Gemini returned an empty response.');
      return text;
    };

    let lastErr: unknown;
    for (let i = 0; i < candidates.length; i += 1) {
      const model = candidates[i];
      try {
        const text = await invokeGeminiRest(model);
        return { text, modelUsed: model, usedFallback: i > 0 };
      } catch (err) {
        lastErr = err;
        const status = (err as { status?: number })?.status;
        if (status !== 402 && status !== 429 && status !== 503 && status !== 404) {
          throw err;
        }
      }
    }
    const lastStatus = (lastErr as { status?: number })?.status;
    if (lastStatus === 402) {
      throw new Error(
        'Gemini API error (402): Prepayment credits are depleted on this Google AI Studio project. Switch to OpenRouter (Free Models Only) in AI Settings or manage billing in AI Studio.'
      );
    }
    throw lastErr instanceof Error ? lastErr : new Error('Gemini API request failed.');
  }

  const baseUrl =
    byok.provider === 'openrouter'
      ? 'https://openrouter.ai/api/v1'
      : byok.baseUrl || '';

  if (!isPublicSafeHttpsUrl(baseUrl)) {
    throw new Error('Custom provider Base URL must be a valid public HTTPS endpoint.');
  }

  const model =
    preferredModel ||
    (byok.provider === 'openrouter' ? 'openrouter/free' : '');
  if (!model) {
    throw new Error('Model name is required for the selected BYOK provider.');
  }

  const endpoint = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
  const invokeOpenAiCompatible = async (targetModel: string): Promise<string> => {
    const res = await fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${byok.apiKey}`,
      },
      body: JSON.stringify({
        model: targetModel,
        temperature: 0.2,
        max_tokens: 2200,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const err = new Error(
        `Provider API error (${res.status}) on "${targetModel}": ${errText.slice(0, 180)}`
      ) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Provider returned an empty response.');
    return text;
  };

  try {
    const text = await invokeOpenAiCompatible(model);
    return { text, modelUsed: model, usedFallback: false };
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (
      byok.provider === 'openrouter' &&
      model !== 'openrouter/free' &&
      (status === 404 || status === 429 || status === 503)
    ) {
      const text = await invokeOpenAiCompatible('openrouter/free');
      return { text, modelUsed: 'openrouter/free', usedFallback: true };
    }
    throw err;
  }
}

function buildDirectRunbookFromJson(
  parsed: Record<string, unknown>,
  params: {
    product: string;
    topic: string;
    environmentScope: EnvironmentScope;
    providerUsed: ProviderId;
    modelUsed: string;
    usedFallback: boolean;
  }
): Runbook {
  const now = new Date().toISOString();
  const id = `rb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const needsMoreDetails = Boolean(parsed.needsMoreDetails);
  const clarifyingQuestions = Array.isArray(parsed.clarifyingQuestions)
    ? parsed.clarifyingQuestions.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).slice(0, 5)
    : [];

  const commands = (Array.isArray(parsed.commands) ? parsed.commands : []).slice(0, 12).map((c, idx) => {
    const item = c as Record<string, unknown>;
    const osVal = String(item.os || params.environmentScope).toLowerCase();
    const os: EnvironmentScope =
      osVal === 'linux' || osVal === 'windows' || osVal === 'mac' ? osVal : 'all';
    return {
      id: `${id}_cmd_${idx + 1}`,
      title: String(item.title || `Command ${idx + 1}`).slice(0, 120),
      syntax: String(item.syntax || '').slice(0, 400),
      example: String(item.example || '').slice(0, 600),
      explanation: String(item.explanation || '').slice(0, 400),
      os,
    };
  });

  const troubleshooting = (Array.isArray(parsed.troubleshooting) ? parsed.troubleshooting : [])
    .slice(0, 8)
    .map((t, idx) => {
      const item = t as Record<string, unknown>;
      return {
        id: `${id}_ts_${idx + 1}`,
        symptom: String(item.symptom || `Issue ${idx + 1}`).slice(0, 200),
        probableCause: String(item.probableCause || '').slice(0, 300),
        steps: Array.isArray(item.steps)
          ? item.steps.filter((s): s is string => typeof s === 'string').slice(0, 8)
          : [],
        verificationCommand: item.verificationCommand
          ? String(item.verificationCommand).slice(0, 300)
          : undefined,
      };
    });

  const logDirectories = (Array.isArray(parsed.logDirectories) ? parsed.logDirectories : [])
    .slice(0, 10)
    .map((l, idx) => {
      const item = l as Record<string, unknown>;
      const osVal = String(item.os || params.environmentScope).toLowerCase();
      const os: EnvironmentScope =
        osVal === 'linux' || osVal === 'windows' || osVal === 'mac' ? osVal : 'all';
      return {
        id: `${id}_log_${idx + 1}`,
        path: String(item.path || '').slice(0, 260),
        os,
        purpose: String(item.purpose || '').slice(0, 260),
        keyFiles: Array.isArray(item.keyFiles)
          ? item.keyFiles.filter((f): f is string => typeof f === 'string').slice(0, 8)
          : [],
      };
    });

  const dependencies = Array.isArray(parsed.dependencies)
    ? parsed.dependencies.slice(0, 10).map((d) => {
        const item = d as Record<string, unknown>;
        return {
          name: String(item.name || '').slice(0, 120),
          role: String(item.role || '').slice(0, 240),
          required: Boolean(item.required ?? true),
        };
      })
    : [];

  const features = Array.isArray(parsed.features)
    ? parsed.features.slice(0, 10).map((f) => {
        const item = f as Record<string, unknown>;
        return {
          name: String(item.name || '').slice(0, 120),
          description: String(item.description || '').slice(0, 280),
        };
      })
    : [];

  const keyTakeaways = Array.isArray(parsed.keyTakeaways)
    ? parsed.keyTakeaways.filter((k): k is string => typeof k === 'string').slice(0, 10)
    : [];

  const limitations = Array.isArray(parsed.limitations)
    ? parsed.limitations.slice(0, 10).map((l) => {
        const item = l as Record<string, unknown>;
        const sev = String(item.severity || 'medium').toLowerCase();
        return {
          title: String(item.title || '').slice(0, 120),
          detail: String(item.detail || '').slice(0, 300),
          severity: (sev === 'high' || sev === 'low' ? sev : 'medium') as 'low' | 'medium' | 'high',
        };
      })
    : [];

  const rawExpected = parsed.expectedBehavior as Record<string, unknown> | undefined;
  const rawStatus = String(rawExpected?.status || 'by-design').toLowerCase();
  const expectedStatus = (
    rawStatus === 'known-issue' || rawStatus === 'expected' || rawStatus === 'na' || rawStatus === 'by-design'
      ? rawStatus
      : 'by-design'
  ) as 'by-design' | 'known-issue' | 'expected' | 'na';

  const rb: Runbook = {
    id,
    ownerId: 'guest',
    product: params.product,
    topic: params.topic,
    environmentScope: params.environmentScope,
    summary: String(parsed.summary || 'Summary unavailable.').slice(0, 1200),
    dependencies,
    features: features.slice(0, 6),
    keyTakeaways: keyTakeaways.slice(0, 12),
    limitations,
    expectedBehavior: {
      status: expectedStatus,
      summary: String(rawExpected?.summary || 'Standard expected platform behavior by design.').slice(0, 400),
    },
    commands,
    troubleshooting,
    logDirectories,
    helpLinks: sanitizeHelpLinks(
      Array.isArray(parsed.helpLinks)
        ? (parsed.helpLinks as Array<{ title?: string; url?: string; sourceType?: 'official-doc' | 'help-article' | 'official-video' }>)
        : []
    ),
    mindMapBranches: [],
    mermaidDiagram: sanitizeMermaidCode(
      typeof parsed.mermaidDiagram === 'string' ? parsed.mermaidDiagram : undefined,
      params.product,
      params.topic
    ),
    confidenceScore: normalizeConfidenceScore(
      parsed.confidenceScore as Partial<ConfidenceScore> | undefined,
      needsMoreDetails
    ),
    needsMoreDetails,
    clarifyingQuestions,
    providerUsed: params.providerUsed,
    modelUsed: params.modelUsed,
    usedFallback: params.usedFallback,
    completedStepIds: [],
    createdAt: now,
    updatedAt: now,
  };

  rb.mindMapBranches = buildMindMapFromRunbook(rb);
  return rb;
}

export async function fetchProviders(): Promise<ProviderStatus[]> {
  const byok = loadSessionByokConfig();
  try {
    const res = await fetch(`${API_BASE}/api/providers`);
    const data = await parseApiResponse<{ providers: ProviderStatus[] }>(res);
    return data.providers.map((p) =>
      byok && byok.provider === p.id ? { ...p, configured: true } : p
    );
  } catch {
    return [
      {
        id: 'gemini',
        label: 'Gemini Free Tier (Default)',
        configured: Boolean(byok && byok.provider === 'gemini'),
        primaryModel: 'gemini-4-hydrogen',
        fallbackModel: 'gemini-3.1-flash-lite',
        description: byok
          ? 'Using session BYOK configuration.'
          : 'Configure a BYOK key in Settings or set VITE_API_BASE_URL for static hosting.',
      },
    ];
  }
}

export async function generateRunbookApi(params: {
  product: string;
  topic: string;
  environmentScope: EnvironmentScope;
  extraContext?: string;
  provider: ProviderId;
  model?: string;
}): Promise<Runbook> {
  try {
    const res = await fetch(`${API_BASE}/api/runbook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await parseApiResponse<{ runbook: Runbook }>(res);
    return data.runbook;
  } catch (err) {
    const byok = loadSessionByokConfig();
    const isUnconfiguredServerKey =
      Boolean(byok) && err instanceof Error && /not configured/i.test(err.message);
    const isStaticOrOffline =
      err instanceof StaticBackendUnavailableError || err instanceof TypeError;
    if (!isStaticOrOffline && !isUnconfiguredServerKey) throw err;

    if (!byok) {
      throw new StaticBackendUnavailableError(
        err instanceof Error ? err.message : 'Static host cannot execute /api/runbook.'
      );
    }

    const systemInstruction = `You are an Enterprise Support & SRE Technical Writer. Return concise, high-signal JSON only with keys: summary (2-3 sentences), needsMoreDetails (boolean), clarifyingQuestions (up to 3 strings), confidenceScore {overall, clarity, grounding, completeness, rationale}, dependencies (3-5 items: [{name, role, required}]), features (3-5 items: [{name, description}]), keyTakeaways (4-6 concise strings), limitations (2-3 items: [{title, detail, severity}]), expectedBehavior {status, summary}, commands (3-6 practical items: [{title, syntax, example, explanation, os}]), troubleshooting (2-3 items: [{symptom, probableCause, steps, verificationCommand}]), logDirectories (1-3 items: [{path, os, purpose, keyFiles}]), helpLinks (official https:// links only: [{title, url, sourceType}]), mermaidDiagram (compact flowchart LR representing either architecture or flow with short quoted node labels).`;
    const prompt = `Create an operational runbook for Product: ${params.product}, Topic: ${params.topic}, Environment: ${params.environmentScope}${params.extraContext ? `, Extra context: ${params.extraContext}` : ''}. Include only official vendor https:// documentation links.`;

    const direct = await callDirectByok({
      byok,
      modelOverride: params.model,
      systemInstruction,
      prompt,
    });
    const parsed = safeParseJson<Record<string, unknown>>(direct.text);
    return buildDirectRunbookFromJson(parsed, {
      product: params.product,
      topic: params.topic,
      environmentScope: params.environmentScope,
      providerUsed: byok.provider,
      modelUsed: direct.modelUsed,
      usedFallback: direct.usedFallback,
    });
  }
}

export interface AssistantReplyPayload {
  answer: string;
  confidenceScore: ConfidenceScore;
  needsMoreDetails: boolean;
  clarifyingQuestions: string[];
  providerUsed: string;
  modelUsed: string;
  usedFallback: boolean;
}

export async function sendAssistantApi(params: {
  endpoint: 'chat' | 'diagnose';
  message: string;
  provider: ProviderId;
  model?: string;
  runbookContext: {
    product: string;
    topic: string;
    environmentScope: EnvironmentScope;
    summary: string;
    logDirectories: string[];
  };
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<AssistantReplyPayload> {
  try {
    const res = await fetch(`${API_BASE}/api/${params.endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: params.message,
        provider: params.provider,
        model: params.model,
        runbookContext: params.runbookContext,
        history: params.history,
      }),
    });
    return await parseApiResponse<AssistantReplyPayload>(res);
  } catch (err) {
    const byok = loadSessionByokConfig();
    const isUnconfiguredServerKey =
      Boolean(byok) && err instanceof Error && /not configured/i.test(err.message);
    const isStaticOrOffline =
      err instanceof StaticBackendUnavailableError || err instanceof TypeError;
    if (!isStaticOrOffline && !isUnconfiguredServerKey) throw err;

    if (!byok) {
      throw new StaticBackendUnavailableError(
        err instanceof Error ? err.message : 'Static host cannot execute assistant endpoint.'
      );
    }

    const isLogMode = params.endpoint === 'diagnose';
    const systemInstruction = `You are an Enterprise Support & Troubleshooting Assistant. Product: ${params.runbookContext.product}, Topic: ${params.runbookContext.topic}, OS: ${params.runbookContext.environmentScope}. Return strictly valid JSON with keys: answer, needsMoreDetails, clarifyingQuestions, confidenceScore {overall, clarity, grounding, completeness, rationale}.`;
    const prompt = `${isLogMode ? 'Diagnose this error log:\n' : 'Answer this troubleshooting question:\n'}${params.message}`;

    const direct = await callDirectByok({
      byok,
      modelOverride: params.model,
      systemInstruction,
      prompt,
    });
    const parsed = safeParseJson<Record<string, unknown>>(direct.text);
    const needsMoreDetails = Boolean(parsed.needsMoreDetails);
    return {
      answer: String(parsed.answer || 'No response generated.').slice(0, 4000),
      needsMoreDetails,
      clarifyingQuestions: Array.isArray(parsed.clarifyingQuestions)
        ? parsed.clarifyingQuestions.filter((q): q is string => typeof q === 'string').slice(0, 4)
        : [],
      confidenceScore: normalizeConfidenceScore(
        parsed.confidenceScore as Partial<ConfidenceScore> | undefined,
        needsMoreDetails
      ),
      providerUsed: byok.provider,
      modelUsed: direct.modelUsed,
      usedFallback: direct.usedFallback,
    };
  }
}

export async function draftKnowledgeWithAiApi(params: {
  topicName: string;
  helpArticleUrl?: string;
  existingSummary?: string;
  existingCommands?: string;
  provider: ProviderId;
  model?: string;
}): Promise<{ summary: string; commandsText: string }> {
  const prompt = [
    `Topic Name: ${params.topicName}`,
    params.helpArticleUrl ? `Help Article URL: ${params.helpArticleUrl}` : '',
    params.existingSummary ? `Current Summary: ${params.existingSummary}` : '',
    params.existingCommands ? `Current Commands: ${params.existingCommands}` : '',
    'Provide (1) a clear, concise technical Summary (2-4 sentences) and (2) practical CLI/API reference commands.',
  ]
    .filter(Boolean)
    .join('\n');

  const reply = await sendAssistantApi({
    endpoint: 'chat',
    message: `${prompt}\nFormat your answer clearly with a short summary paragraph followed by reference commands.`,
    provider: params.provider,
    model: params.model,
    runbookContext: {
      product: params.topicName,
      topic: params.topicName,
      environmentScope: 'all',
      summary: params.existingSummary || '',
      logDirectories: [],
    },
    history: [],
  });

  const answer = reply.answer.trim();
  const fenceMatch = answer.match(/```(?:\w+)?\n([\s\S]*?)```/);
  if (fenceMatch) {
    const commandsText = fenceMatch[1].trim();
    const summary = answer.replace(fenceMatch[0], '').replace(/\n{3,}/g, '\n\n').trim();
    return {
      summary: summary || params.existingSummary || answer.slice(0, 400),
      commandsText: commandsText || params.existingCommands || '',
    };
  }

  return {
    summary: answer.slice(0, 1200),
    commandsText: params.existingCommands || '',
  };
}
