import type { ConfidenceScore, EnvironmentScope, ProviderId, ProviderStatus, Runbook } from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function parseApiResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { error?: string; details?: string[] })?.error ||
      `Request failed with HTTP ${res.status}`;
    const details = (data as { details?: string[] })?.details;
    throw new Error(details?.length ? `${message}: ${details.join('; ')}` : message);
  }
  return data as T;
}

export async function fetchProviders(): Promise<ProviderStatus[]> {
  try {
    const res = await fetch(`${API_BASE}/api/providers`);
    const data = await parseApiResponse<{ providers: ProviderStatus[] }>(res);
    return data.providers;
  } catch {
    return [
      {
        id: 'gemini',
        label: 'Gemini Free Tier (Default)',
        configured: false,
        primaryModel: 'gemini-4-hydrogen',
        fallbackModel: 'gemini-3.1-flash-lite',
        description: 'Requires backend proxy server (configure VITE_API_BASE_URL for static GitHub Pages).',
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
}): Promise<Runbook> {
  const res = await fetch(`${API_BASE}/api/runbook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseApiResponse<{ runbook: Runbook }>(res);
  return data.runbook;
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
  runbookContext: {
    product: string;
    topic: string;
    environmentScope: EnvironmentScope;
    summary: string;
    logDirectories: string[];
  };
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<AssistantReplyPayload> {
  const res = await fetch(`${API_BASE}/api/${params.endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: params.message,
      provider: params.provider,
      runbookContext: params.runbookContext,
      history: params.history,
    }),
  });
  return parseApiResponse<AssistantReplyPayload>(res);
}
