import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearSessionByokConfig,
  filterFreeOpenRouterModels,
  generateRunbookApi,
  saveSessionByokConfig,
  sendAssistantApi,
  StaticBackendUnavailableError,
  verifyProviderConnection,
} from '../../src/services/apiClient';

const storageMap = new Map<string, string>();
const mockSessionStorage = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, val: string) => {
    storageMap.set(key, val);
  },
  removeItem: (key: string) => {
    storageMap.delete(key);
  },
  clear: () => storageMap.clear(),
  key: (idx: number) => Array.from(storageMap.keys())[idx] ?? null,
  get length() {
    return storageMap.size;
  },
};

describe('apiClient 405 static-host handling & BYOK fallback', () => {
  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('sessionStorage', mockSessionStorage);
  });

  afterEach(() => {
    clearSessionByokConfig();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('throws StaticBackendUnavailableError on HTTP 405 when no BYOK key is configured', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('Method Not Allowed', { status: 405 })
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      generateRunbookApi({
        product: 'Tableau Next',
        topic: 'Permissions',
        environmentScope: 'mac',
        provider: 'gemini',
      })
    ).rejects.toBeInstanceOf(StaticBackendUnavailableError);

    await expect(
      sendAssistantApi({
        endpoint: 'chat',
        message: 'Check logs',
        provider: 'gemini',
        runbookContext: {
          product: 'Tableau Next',
          topic: 'Permissions',
          environmentScope: 'mac',
          summary: 'Summary',
          logDirectories: [],
        },
        history: [],
      })
    ).rejects.toBeInstanceOf(StaticBackendUnavailableError);
  });

  it('falls back to direct BYOK call when /api/runbook returns HTTP 405', async () => {
    saveSessionByokConfig({
      provider: 'gemini',
      apiKey: 'test-gemini-byok-key',
    });

    const runbookPayload = {
      summary: 'Direct BYOK runbook',
      needsMoreDetails: false,
      clarifyingQuestions: [],
      confidenceScore: { overall: 9, clarity: 9, grounding: 9, completeness: 9, rationale: 'OK' },
      dependencies: [],
      features: [],
      keyTakeaways: ['Verify permissions'],
      limitations: [],
      commands: [],
      troubleshooting: [],
      logDirectories: [],
      helpLinks: [],
      mermaidDiagram: 'flowchart LR\nA["Start"] --> B["End"]',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Method Not Allowed', { status: 405 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(runbookPayload) }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const rb = await generateRunbookApi({
      product: 'Data 360',
      topic: 'Zero-Copy',
      environmentScope: 'mac',
      provider: 'gemini',
    });

    expect(rb.summary).toBe('Direct BYOK runbook');
    expect(rb.providerUsed).toBe('gemini');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain('generativelanguage.googleapis.com');
  });

  it('falls back to direct BYOK when server returns 400 GEMINI_API_KEY is not configured', async () => {
    saveSessionByokConfig({
      provider: 'gemini',
      apiKey: 'test-gemini-byok-key',
    });

    const runbookPayload = {
      summary: 'Recovered via BYOK on server 400',
      needsMoreDetails: false,
      clarifyingQuestions: [],
      confidenceScore: { overall: 9, clarity: 9, grounding: 9, completeness: 9, rationale: 'OK' },
      dependencies: [],
      features: [],
      keyTakeaways: [],
      limitations: [],
      commands: [],
      troubleshooting: [],
      logDirectories: [],
      helpLinks: [],
      mermaidDiagram: 'flowchart LR\nA["Start"] --> B["End"]',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(runbookPayload) }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const rb = await generateRunbookApi({
      product: 'Docker',
      topic: 'Networking',
      environmentScope: 'linux',
      provider: 'gemini',
    });

    expect(rb.summary).toBe('Recovered via BYOK on server 400');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('uses the user-selected OpenRouter model instead of a hardcoded slug', async () => {
    saveSessionByokConfig({
      provider: 'openrouter',
      apiKey: 'test-or-key',
      model: 'google/gemma-3-27b-it',
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Method Not Allowed', { status: 405 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    answer: 'Answer from gemma-3-27b-it',
                    needsMoreDetails: false,
                    clarifyingQuestions: [],
                    confidenceScore: { overall: 9, clarity: 9, grounding: 9, completeness: 9, rationale: 'OK' },
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const reply = await sendAssistantApi({
      endpoint: 'chat',
      message: 'Check logs',
      provider: 'openrouter',
      model: 'google/gemma-3-27b-it',
      runbookContext: {
        product: 'Linux',
        topic: 'systemd',
        environmentScope: 'linux',
        summary: 'Summary',
        logDirectories: [],
      },
      history: [],
    });

    expect(reply.modelUsed).toBe('google/gemma-3-27b-it');
    const bodySent = JSON.parse(String(fetchMock.mock.calls[1][1]?.body || '{}'));
    expect(bodySent.model).toBe('google/gemma-3-27b-it');
  });

  it('filters OpenRouter catalog strictly to $0 free text models and auto-falls back to openrouter/free on 404', async () => {
    const filtered = filterFreeOpenRouterModels([
      { id: 'paid/gpt-4o', name: 'GPT-4o', pricing: { prompt: '0.000005', completion: '0.000015' } },
      { id: 'google/lyria-3-pro-preview', name: 'Lyria', pricing: { prompt: '0', completion: '0' } },
      { id: 'google/gemma-4-26b-a4b-it:free', name: 'Gemma 4 Free', pricing: { prompt: '0', completion: '0' }, architecture: { output_modalities: ['text'] } },
      { id: 'openrouter/free', name: 'Free Router', pricing: { prompt: '0', completion: '0' } },
    ]);
    expect(filtered.map((m) => m.id)).toEqual(['openrouter/free', 'google/gemma-4-26b-a4b-it:free']);

    saveSessionByokConfig({
      provider: 'openrouter',
      apiKey: 'test-or-key',
      model: 'stale/model:free',
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Method Not Allowed', { status: 405 }))
      .mockResolvedValueOnce(new Response('Unavailable for free', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    answer: 'Recovered via openrouter/free',
                    needsMoreDetails: false,
                    clarifyingQuestions: [],
                    confidenceScore: { overall: 9, clarity: 9, grounding: 9, completeness: 9, rationale: 'OK' },
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const reply = await sendAssistantApi({
      endpoint: 'chat',
      message: 'Check status',
      provider: 'openrouter',
      model: 'stale/model:free',
      runbookContext: {
        product: 'Linux',
        topic: 'systemd',
        environmentScope: 'linux',
        summary: 'Summary',
        logDirectories: [],
      },
      history: [],
    });

    expect(reply.modelUsed).toBe('openrouter/free');
    expect(reply.usedFallback).toBe(true);
  });

  it('verifies Gemini connection, falls back from 402 to gemini-2.5-flash-lite, and fails cleanly on invalid keys', async () => {
    const okFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ models: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: { code: 402, message: 'Prepayment credits are depleted.' } }),
          { status: 402, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', okFetch);

    const okResult = await verifyProviderConnection({
      provider: 'gemini',
      apiKey: 'AIzaTestKey123',
      model: 'gemini-2.5-flash',
    });
    expect(okResult.ok).toBe(true);
    expect(okResult.resolvedModel).toBe('gemini-2.5-flash-lite');
    expect(okResult.message).toMatch(/Connection successful/i);

    const invalidFetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: 401, message: 'API key not valid' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', invalidFetch);

    const badResult = await verifyProviderConnection({
      provider: 'gemini',
      apiKey: 'AIzaInvalidKey',
      model: 'gemini-2.5-flash-lite',
    });
    expect(badResult.ok).toBe(false);
    expect(badResult.message).toMatch(/Connection failed/i);

    const all402Fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ models: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: 402, message: 'Your prepayment credits are depleted.' } }),
          { status: 402, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', all402Fetch);

    const depletedResult = await verifyProviderConnection({
      provider: 'gemini',
      apiKey: 'AIzaDepletedKey',
      model: 'gemini-2.5-flash',
    });
    expect(depletedResult.ok).toBe(false);
    expect(depletedResult.message).toMatch(/Connection failed/i);
    expect(depletedResult.message).toMatch(/OpenRouter/i);
  });

  it('verifies OpenRouter connection on 200 and reports Connection failed on 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ data: { label: 'test-key' } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ error: { message: 'Invalid key' } }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          })
        )
    );

    const ok = await verifyProviderConnection({
      provider: 'openrouter',
      apiKey: 'sk-or-valid',
      model: 'openrouter/free',
    });
    expect(ok.ok).toBe(true);
    expect(ok.message).toMatch(/Connection successful/i);

    const fail = await verifyProviderConnection({
      provider: 'openrouter',
      apiKey: 'sk-or-bad',
      model: 'openrouter/free',
    });
    expect(fail.ok).toBe(false);
    expect(fail.message).toMatch(/Connection failed/i);
  });

  it('surfaces a clean 402 error without recommending gemini-2.5-flash when all Gemini models return 402, and avoids "signal is aborted without reason" on aborts', async () => {
    saveSessionByokConfig({
      provider: 'gemini',
      apiKey: 'AIzaDepletedKey',
      model: 'gemini-2.5-flash',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: RequestInfo | URL) => {
        const target = String(url);
        if (target.startsWith('/api/')) {
          return Promise.resolve(new Response('Not found', { status: 405 }));
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({ error: { code: 402, message: 'Your prepayment credits are depleted.' } }),
            { status: 402, headers: { 'Content-Type': 'application/json' } }
          )
        );
      })
    );

    await expect(
      generateRunbookApi({
        product: 'Tableau',
        topic: 'Permissions',
        environmentScope: 'linux',
        provider: 'gemini',
        model: 'gemini-2.5-flash',
      })
    ).rejects.toThrow(/OpenRouter \(Free Models Only\)/i);

    const abortErr = new DOMException('signal is aborted without reason', 'AbortError');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: RequestInfo | URL) => {
        const target = String(url);
        if (target.startsWith('/api/')) {
          return Promise.resolve(new Response('Not found', { status: 405 }));
        }
        return Promise.reject(abortErr);
      })
    );

    await expect(
      sendAssistantApi({
        endpoint: 'chat',
        message: 'Check logs',
        provider: 'openrouter',
        model: 'openrouter/free',
        runbookContext: {
          product: 'Linux',
          topic: 'systemd',
          environmentScope: 'linux',
          summary: 'Summary',
          logDirectories: [],
        },
        history: [],
      })
    ).rejects.toThrow(/timed out/i);
  });
});
