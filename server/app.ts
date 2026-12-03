import express from 'express';
import { z } from 'zod';
import {
  generateStructuredRunbook,
  getConfiguredProviders,
  runAssistantTurn,
  type AiDeps,
} from './aiRouter';

const RunbookRequestSchema = z.object({
  product: z.string().trim().min(1, 'Product name is required').max(80),
  topic: z.string().trim().min(2, 'Topic is required').max(140),
  environmentScope: z.enum(['all', 'linux', 'windows', 'mac']).default('all'),
  extraContext: z.string().trim().max(1500).optional(),
  provider: z.enum(['gemini', 'openrouter', 'custom']).default('gemini'),
  model: z.string().trim().max(120).optional(),
});

const AssistantRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message or error log is required').max(6000),
  mode: z.enum(['chat', 'log-diagnosis']).default('chat'),
  provider: z.enum(['gemini', 'openrouter', 'custom']).default('gemini'),
  model: z.string().trim().max(120).optional(),
  runbookContext: z.object({
    product: z.string().trim().max(80),
    topic: z.string().trim().max(140),
    environmentScope: z.enum(['all', 'linux', 'windows', 'mac']).default('all'),
    summary: z.string().trim().max(1500).default(''),
    logDirectories: z.array(z.string().max(260)).max(12).default([]),
  }),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      })
    )
    .max(12)
    .default([]),
});

interface RateBucket {
  count: number;
  resetAt: number;
}

export function createApiApp(options?: { aiDeps?: AiDeps; rateLimitMax?: number }) {
  const app = express();
  const rateBuckets = new Map<string, RateBucket>();
  const RATE_WINDOW_MS = 60_000;
  const RATE_MAX = options?.rateLimitMax ?? 30;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Safe security headers (iframe-compatible; no X-Frame-Options)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Simple sliding-window per-IP rate limiter for /api/* AI routes
  const apiRateLimiter: express.RequestHandler = (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = rateBuckets.get(ip);
    if (!existing || now > existing.resetAt) {
      rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
      return next();
    }
    if (existing.count >= RATE_MAX) {
      return res.status(429).json({
        error: 'Rate limit exceeded. Please wait a minute before sending more AI requests.',
      });
    }
    existing.count += 1;
    return next();
  };

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'runbook-atlas' });
  });

  app.get('/api/providers', (_req, res) => {
    res.json({ providers: getConfiguredProviders() });
  });

  app.post('/api/runbook', apiRateLimiter, async (req, res) => {
    const parsed = RunbookRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid runbook request',
        details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    try {
      const runbook = await generateStructuredRunbook(parsed.data, options?.aiDeps);
      return res.json({ runbook });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate runbook';
      const status = /not configured|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)
        ? 400
        : /429|RESOURCE_EXHAUSTED/i.test(message)
        ? 429
        : 502;
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/chat', apiRateLimiter, async (req, res) => {
    const parsed = AssistantRequestSchema.safeParse({ ...req.body, mode: 'chat' });
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid chat request',
        details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    try {
      const reply = await runAssistantTurn(parsed.data, options?.aiDeps);
      return res.json(reply);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Assistant request failed';
      const status = /not configured|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)
        ? 400
        : /429|RESOURCE_EXHAUSTED/i.test(message)
        ? 429
        : 502;
      return res.status(status).json({ error: message });
    }
  });

  app.post('/api/diagnose', apiRateLimiter, async (req, res) => {
    const parsed = AssistantRequestSchema.safeParse({ ...req.body, mode: 'log-diagnosis' });
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid log diagnosis request',
        details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    try {
      const reply = await runAssistantTurn(parsed.data, options?.aiDeps);
      return res.json(reply);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Log diagnosis failed';
      const status = /not configured|API_KEY_INVALID|PERMISSION_DENIED/i.test(message)
        ? 400
        : /429|RESOURCE_EXHAUSTED/i.test(message)
        ? 429
        : 502;
      return res.status(status).json({ error: message });
    }
  });

  return app;
}
