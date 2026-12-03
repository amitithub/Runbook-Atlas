import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApiApp } from '../../server/app';
import { GEMINI_FALLBACK_MODEL, GEMINI_PRIMARY_MODEL } from '../../server/aiRouter';

const MOCK_RUNBOOK_JSON = JSON.stringify({
  summary: 'Simplified Tableau Next permission troubleshooting guide.',
  needsMoreDetails: false,
  clarifyingQuestions: [],
  confidenceScore: {
    overall: 9,
    clarity: 9,
    grounding: 9,
    completeness: 9,
    rationale: 'Verified against official documentation.',
  },
  dependencies: [{ name: 'Data 360', role: 'Provides DMOs', required: true }],
  features: [{ name: 'Tableau Semantics', description: 'Governed metrics layer.' }],
  keyTakeaways: ['Verify Data Space access alongside Workspace permissions.'],
  limitations: [{ title: 'Single Data Space', detail: 'Scoped to one Data Space.', severity: 'medium' }],
  commands: [
    {
      title: 'Check Perm Sets',
      syntax: 'sf data query --query "<SOQL>"',
      example: 'sf data query --query "SELECT Id FROM PermissionSet"',
      explanation: 'Lists active permission sets.',
      os: 'cloud',
    },
  ],
  troubleshooting: [
    {
      symptom: 'Empty workspace',
      probableCause: 'Missing DMO read permission',
      steps: ['Check Data Space assignment', 'Verify Workspace Viewer role'],
    },
  ],
  logDirectories: [
    {
      path: 'Setup -> Event Monitoring',
      os: 'cloud',
      purpose: 'Access logs',
      keyFiles: ['EventLogFile'],
    },
  ],
  helpLinks: [
    { title: 'Tableau Next Docs', url: 'https://help.tableau.com/current/tableau-next/en-us/index.html', sourceType: 'official-doc' },
    { title: 'Untrusted Blog', url: 'https://untrusted-site.example.net/post', sourceType: 'help-article' },
  ],
  mermaidDiagram: 'flowchart TD\nA["User"] --> B["Data 360 DMO"]',
});

describe('Express API Gateway Integration Tests (F-01, F-02, F-03, F-08, F-15)', () => {
  it('returns health status and provider metadata without leaking secrets', async () => {
    const app = createApiApp();
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const providers = await request(app).get('/api/providers');
    expect(providers.status).toBe(200);
    expect(Array.isArray(providers.body.providers)).toBe(true);
    expect(JSON.stringify(providers.body)).not.toContain('AIza');
  });

  it('validates payloads via Zod and rejects missing product/topic with HTTP 400', async () => {
    const app = createApiApp();
    const res = await request(app).post('/api/runbook').send({ product: '', topic: 'a' });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Invalid runbook request');
  });

  it('generates structured runbook on primary gemini-4-hydrogen and strips untrusted links', async () => {
    const callGemini = vi.fn().mockResolvedValue({
      text: MOCK_RUNBOOK_JSON,
      groundingLinks: [{ title: 'Salesforce Help', url: 'https://help.salesforce.com/s/' }],
    });
    const app = createApiApp({ aiDeps: { callGemini, delayMs: async () => {} } });

    const res = await request(app).post('/api/runbook').send({
      product: 'Tableau Next',
      topic: 'Workspace Permissions',
      environmentScope: 'cloud',
      provider: 'gemini',
    });

    expect(res.status).toBe(200);
    expect(res.body.runbook.modelUsed).toBe(GEMINI_PRIMARY_MODEL);
    expect(res.body.runbook.usedFallback).toBe(false);
    // Untrusted blog stripped; both official docs retained
    expect(res.body.runbook.helpLinks).toHaveLength(2);
    expect(res.body.runbook.helpLinks.every((l: { url: string }) => l.url.startsWith('https://'))).toBe(true);
    expect(res.body.runbook.mindMapBranches.length).toBeGreaterThan(0);
    expect(res.body.runbook.mermaidDiagram).toContain('flowchart TD');
  });

  it('automatically falls back from gemini-4-hydrogen to gemini-3.1-flash-lite on HTTP 429', async () => {
    const callGemini = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429 }))
      .mockResolvedValueOnce({ text: MOCK_RUNBOOK_JSON, groundingLinks: [] });

    const app = createApiApp({ aiDeps: { callGemini, delayMs: async () => {} } });
    const res = await request(app).post('/api/runbook').send({
      product: 'Linux',
      topic: 'systemd crash debugging',
      environmentScope: 'linux',
      provider: 'gemini',
    });

    expect(res.status).toBe(200);
    expect(callGemini).toHaveBeenCalledTimes(2);
    expect(callGemini.mock.calls[0][0].model).toBe(GEMINI_PRIMARY_MODEL);
    expect(callGemini.mock.calls[1][0].model).toBe(GEMINI_FALLBACK_MODEL);
    expect(res.body.runbook.modelUsed).toBe(GEMINI_FALLBACK_MODEL);
    expect(res.body.runbook.usedFallback).toBe(true);
  });

  it('caps confidence score <= 5 and returns clarifying questions when error log lacks context', async () => {
    const callGemini = vi.fn().mockResolvedValue({
      text: JSON.stringify({
        answer: 'The pasted message is too generic to identify a specific cause.',
        needsMoreDetails: true,
        clarifyingQuestions: ['Which Salesforce edition are you running?', 'What is the full stack trace?'],
        confidenceScore: {
          overall: 8,
          clarity: 8,
          grounding: 4,
          completeness: 3,
          rationale: 'Missing full stack trace.',
        },
      }),
      groundingLinks: [],
    });

    const app = createApiApp({ aiDeps: { callGemini, delayMs: async () => {} } });
    const res = await request(app).post('/api/diagnose').send({
      message: 'Error 500 occurred',
      provider: 'gemini',
      runbookContext: {
        product: 'Salesforce CRM',
        topic: 'Flow Limits',
        environmentScope: 'cloud',
        summary: 'Flow troubleshooting',
        logDirectories: [],
      },
      history: [],
    });

    expect(res.status).toBe(200);
    expect(res.body.needsMoreDetails).toBe(true);
    expect(res.body.confidenceScore.overall).toBeLessThanOrEqual(5);
    expect(res.body.clarifyingQuestions).toHaveLength(2);
  });

  it('enforces per-IP rate limiting cleanly', async () => {
    const callGemini = vi.fn().mockResolvedValue({ text: MOCK_RUNBOOK_JSON, groundingLinks: [] });
    const app = createApiApp({ aiDeps: { callGemini, delayMs: async () => {} }, rateLimitMax: 2 });

    const payload = { product: 'Data 360', topic: 'Streams', environmentScope: 'cloud' };
    expect((await request(app).post('/api/runbook').send(payload)).status).toBe(200);
    expect((await request(app).post('/api/runbook').send(payload)).status).toBe(200);
    const third = await request(app).post('/api/runbook').send(payload);
    expect(third.status).toBe(429);
  });
});
