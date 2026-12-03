import { GoogleGenAI, Type } from '@google/genai';
import type {
  ConfidenceScore,
  EnvironmentScope,
  ProviderId,
  ProviderStatus,
  Runbook,
} from '../src/types';
import {
  buildMindMapFromRunbook,
  isPublicSafeHttpsUrl,
  normalizeConfidenceScore,
  sanitizeHelpLinks,
  sanitizeMermaidCode,
} from '../src/utils/runbookUtils';

export const GEMINI_PRIMARY_MODEL = 'gemini-4-hydrogen';
export const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';
const DEFAULT_OPENROUTER_FALLBACK = 'meta-llama/llama-3.3-70b-instruct:free';

export interface ProviderExecutionMeta {
  providerUsed: ProviderId;
  modelUsed: string;
  usedFallback: boolean;
}

export interface RunbookRequestPayload {
  product: string;
  topic: string;
  environmentScope: EnvironmentScope;
  extraContext?: string;
  provider?: ProviderId;
  model?: string;
}

export interface ChatRequestPayload {
  message: string;
  mode: 'chat' | 'log-diagnosis';
  runbookContext: {
    product: string;
    topic: string;
    environmentScope: EnvironmentScope;
    summary: string;
    logDirectories: string[];
  };
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  provider?: ProviderId;
  model?: string;
}

export interface AssistantStructuredReply extends ProviderExecutionMeta {
  answer: string;
  confidenceScore: ConfidenceScore;
  needsMoreDetails: boolean;
  clarifyingQuestions: string[];
}

export interface AiDeps {
  callGemini?: (params: {
    model: string;
    systemInstruction: string;
    prompt: string;
    useSearch?: boolean;
    responseSchema?: Record<string, unknown>;
  }) => Promise<{ text: string; groundingLinks: Array<{ title: string; url: string }> }>;
  fetchFn?: typeof fetch;
  delayMs?: (ms: number) => Promise<void>;
}

const defaultDelay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function isRateLimitOrTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number; statusCode?: number })?.status ??
    (err as { status?: number; statusCode?: number })?.statusCode;
  if (status === 429 || status === 503) return true;
  return /429|RESOURCE_EXHAUSTED|rate limit|quota|503|UNAVAILABLE/i.test(msg);
}

export function getConfiguredProviders(): ProviderStatus[] {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const openRouterConfigured = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const customBase = process.env.CUSTOM_AI_BASE_URL?.trim() || '';
  const customConfigured = Boolean(
    process.env.CUSTOM_AI_API_KEY?.trim() &&
      process.env.CUSTOM_AI_MODEL?.trim() &&
      isPublicSafeHttpsUrl(customBase)
  );

  return [
    {
      id: 'gemini',
      label: 'Gemini Free Tier (Default)',
      configured: geminiConfigured,
      primaryModel: GEMINI_PRIMARY_MODEL,
      fallbackModel: GEMINI_FALLBACK_MODEL,
      description: 'Uses gemini-4-hydrogen by default with automatic 429 fallback to gemini-3.1-flash-lite via Settings > Secrets.',
    },
    {
      id: 'openrouter',
      label: 'OpenRouter (Server Secret)',
      configured: openRouterConfigured,
      primaryModel: process.env.OPENROUTER_DEFAULT_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL,
      fallbackModel: process.env.OPENROUTER_FALLBACK_MODEL?.trim() || DEFAULT_OPENROUTER_FALLBACK,
      description: 'Routes through openrouter.ai using OPENROUTER_API_KEY configured in server Secrets.',
    },
    {
      id: 'custom',
      label: 'Custom OpenAI-Compatible',
      configured: customConfigured,
      primaryModel: process.env.CUSTOM_AI_MODEL?.trim() || 'Not configured',
      description: 'Routes to a public HTTPS OpenAI-compatible endpoint (Groq, Mistral, Azure, vLLM) via server Secrets.',
    },
  ];
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function defaultCallGemini(params: {
  model: string;
  systemInstruction: string;
  prompt: string;
  useSearch?: boolean;
  responseSchema?: Record<string, unknown>;
}): Promise<{ text: string; groundingLinks: Array<{ title: string; url: string }> }> {
  const ai = createGeminiClient();
  const config: Record<string, unknown> = {
    systemInstruction: params.systemInstruction,
  };
  if (params.responseSchema) {
    config.responseMimeType = 'application/json';
    config.responseSchema = params.responseSchema;
  }
  if (params.useSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  const response = await ai.models.generateContent({
    model: params.model,
    contents: params.prompt,
    config,
  });

  const chunks =
    (response.candidates?.[0]?.groundingMetadata?.groundingChunks as Array<{
      web?: { uri?: string; title?: string };
    }>) || [];
  const groundingLinks = chunks
    .filter((c) => c?.web?.uri)
    .map((c) => ({
      title: c.web?.title || 'Official Reference',
      url: c.web?.uri || '',
    }));

  return {
    text: (response.text ?? '').trim(),
    groundingLinks,
  };
}

async function callOpenAiCompatible(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  fetchFn: typeof fetch;
  extraHeaders?: Record<string, string>;
}): Promise<string> {
  if (!isPublicSafeHttpsUrl(params.baseUrl)) {
    throw new Error('Blocked unsafe provider base URL. Must be a public HTTPS endpoint.');
  }
  const endpoint = params.baseUrl.replace(/\/$/, '') + '/chat/completions';
  const res = await params.fetchFn(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
      ...(params.extraHeaders || {}),
    },
    body: JSON.stringify({
      model: params.model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.prompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const error = new Error(`Upstream provider error (${res.status}): ${errText.slice(0, 200)}`) as Error & {
      status?: number;
    };
    error.status = res.status;
    throw error;
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('Upstream provider returned an empty response.');
  }
  return content;
}

async function executeWithFallback(params: {
  provider: ProviderId;
  model?: string;
  systemInstruction: string;
  prompt: string;
  useSearch?: boolean;
  responseSchema?: Record<string, unknown>;
  deps?: AiDeps;
}): Promise<{
  text: string;
  groundingLinks: Array<{ title: string; url: string }>;
  meta: ProviderExecutionMeta;
}> {
  const delay = params.deps?.delayMs ?? defaultDelay;
  const fetchFn = params.deps?.fetchFn ?? fetch;
  const requestedModel = params.model?.trim();

  if (params.provider === 'openrouter') {
    const apiKey = process.env.OPENROUTER_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('OPENROUTER_API_KEY is not configured in server Secrets.');
    }
    const primary = requestedModel || process.env.OPENROUTER_DEFAULT_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
    const fallback = process.env.OPENROUTER_FALLBACK_MODEL?.trim() || DEFAULT_OPENROUTER_FALLBACK;
    const headers = {
      'HTTP-Referer': process.env.APP_URL || 'https://runbook-atlas.local',
      'X-Title': 'Runbook Atlas',
    };
    try {
      const text = await callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey,
        model: primary,
        systemInstruction: params.systemInstruction,
        prompt: params.prompt,
        fetchFn,
        extraHeaders: headers,
      });
      return {
        text,
        groundingLinks: [],
        meta: { providerUsed: 'openrouter', modelUsed: primary, usedFallback: false },
      };
    } catch (err) {
      if (!isRateLimitOrTransientError(err)) throw err;
      await delay(350);
      const text = await callOpenAiCompatible({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey,
        model: fallback,
        systemInstruction: params.systemInstruction,
        prompt: params.prompt,
        fetchFn,
        extraHeaders: headers,
      });
      return {
        text,
        groundingLinks: [],
        meta: { providerUsed: 'openrouter', modelUsed: fallback, usedFallback: true },
      };
    }
  }

  if (params.provider === 'custom') {
    const apiKey = process.env.CUSTOM_AI_API_KEY?.trim();
    const baseUrl = process.env.CUSTOM_AI_BASE_URL?.trim() || '';
    const model = requestedModel || process.env.CUSTOM_AI_MODEL?.trim();
    if (!apiKey || !baseUrl || !model) {
      throw new Error(
        'Custom provider requires CUSTOM_AI_API_KEY, CUSTOM_AI_BASE_URL, and CUSTOM_AI_MODEL in server Secrets.'
      );
    }
    const text = await callOpenAiCompatible({
      baseUrl,
      apiKey,
      model,
      systemInstruction: params.systemInstruction,
      prompt: params.prompt,
      fetchFn,
    });
    return {
      text,
      groundingLinks: [],
      meta: { providerUsed: 'custom', modelUsed: model, usedFallback: false },
    };
  }

  // Default: Gemini Free Tier (user-selected model or gemini-4-hydrogen -> 429/503 fallback -> gemini-3.1-flash-lite)
  const geminiPrimary = requestedModel || GEMINI_PRIMARY_MODEL;
  const callGemini = params.deps?.callGemini ?? defaultCallGemini;
  try {
    const res = await callGemini({
      model: geminiPrimary,
      systemInstruction: params.systemInstruction,
      prompt: params.prompt,
      useSearch: params.useSearch,
      responseSchema: params.responseSchema,
    });
    return {
      text: res.text,
      groundingLinks: res.groundingLinks,
      meta: {
        providerUsed: 'gemini',
        modelUsed: geminiPrimary,
        usedFallback: false,
      },
    };
  } catch (err) {
    // If combined search + schema caused a 400, retry primary cleanly without search before falling back
    const errMsg = err instanceof Error ? err.message : String(err);
    if (params.useSearch && /400|INVALID_ARGUMENT|tool|schema/i.test(errMsg)) {
      try {
        const retryPrimary = await callGemini({
          model: geminiPrimary,
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          useSearch: false,
          responseSchema: params.responseSchema,
        });
        return {
          text: retryPrimary.text,
          groundingLinks: retryPrimary.groundingLinks,
          meta: {
            providerUsed: 'gemini',
            modelUsed: geminiPrimary,
            usedFallback: false,
          },
        };
      } catch (retryErr) {
        if (!isRateLimitOrTransientError(retryErr)) throw retryErr;
      }
    } else if (!isRateLimitOrTransientError(err)) {
      throw err;
    }

    await delay(350);
    const fallbackRes = await callGemini({
      model: GEMINI_FALLBACK_MODEL,
      systemInstruction: params.systemInstruction,
      prompt: params.prompt,
      useSearch: false,
      responseSchema: params.responseSchema,
    });
    return {
      text: fallbackRes.text,
      groundingLinks: fallbackRes.groundingLinks,
      meta: {
        providerUsed: 'gemini',
        modelUsed: GEMINI_FALLBACK_MODEL,
        usedFallback: true,
      },
    };
  }
}

function safeParseJson<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

const RUNBOOK_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    needsMoreDetails: { type: Type.BOOLEAN },
    clarifyingQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
    confidenceScore: {
      type: Type.OBJECT,
      properties: {
        overall: { type: Type.INTEGER },
        clarity: { type: Type.INTEGER },
        grounding: { type: Type.INTEGER },
        completeness: { type: Type.INTEGER },
        rationale: { type: Type.STRING },
      },
      required: ['overall', 'clarity', 'grounding', 'completeness', 'rationale'],
    },
    dependencies: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          role: { type: Type.STRING },
          required: { type: Type.BOOLEAN },
        },
        required: ['name', 'role', 'required'],
      },
    },
    features: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ['name', 'description'],
      },
    },
    keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
    limitations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          detail: { type: Type.STRING },
          severity: { type: Type.STRING },
        },
        required: ['title', 'detail', 'severity'],
      },
    },
    commands: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          syntax: { type: Type.STRING },
          example: { type: Type.STRING },
          explanation: { type: Type.STRING },
          os: { type: Type.STRING },
        },
        required: ['title', 'syntax', 'example', 'explanation', 'os'],
      },
    },
    troubleshooting: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          symptom: { type: Type.STRING },
          probableCause: { type: Type.STRING },
          steps: { type: Type.ARRAY, items: { type: Type.STRING } },
          verificationCommand: { type: Type.STRING },
        },
        required: ['symptom', 'probableCause', 'steps'],
      },
    },
    logDirectories: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          path: { type: Type.STRING },
          os: { type: Type.STRING },
          purpose: { type: Type.STRING },
          keyFiles: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['path', 'os', 'purpose', 'keyFiles'],
      },
    },
    helpLinks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          url: { type: Type.STRING },
          sourceType: { type: Type.STRING },
        },
        required: ['title', 'url', 'sourceType'],
      },
    },
    mermaidDiagram: { type: Type.STRING },
  },
  required: [
    'summary',
    'needsMoreDetails',
    'clarifyingQuestions',
    'confidenceScore',
    'dependencies',
    'features',
    'keyTakeaways',
    'limitations',
    'commands',
    'troubleshooting',
    'logDirectories',
    'helpLinks',
    'mermaidDiagram',
  ],
};

const ASSISTANT_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: Type.OBJECT,
  properties: {
    answer: { type: Type.STRING },
    needsMoreDetails: { type: Type.BOOLEAN },
    clarifyingQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
    confidenceScore: {
      type: Type.OBJECT,
      properties: {
        overall: { type: Type.INTEGER },
        clarity: { type: Type.INTEGER },
        grounding: { type: Type.INTEGER },
        completeness: { type: Type.INTEGER },
        rationale: { type: Type.STRING },
      },
      required: ['overall', 'clarity', 'grounding', 'completeness', 'rationale'],
    },
  },
  required: ['answer', 'needsMoreDetails', 'clarifyingQuestions', 'confidenceScore'],
};

export async function generateStructuredRunbook(
  req: RunbookRequestPayload,
  deps?: AiDeps
): Promise<Runbook> {
  const provider: ProviderId = req.provider || 'gemini';
  const systemInstruction = `You are a Principal Enterprise Support & SRE Technical Writer.
Your mission is to make complex products (such as Tableau Next, Salesforce Data 360, Salesforce CRM, Salesforce Platform Admin, Tableau Server, and Linux) crystal clear and simple to understand.
CRITICAL RULES:
1. Strip unnecessary filler or marketing fluff that causes confusion, while preserving all critical operational dependencies, takeaways, limitations, real syntax/commands with examples, step-by-step troubleshooting, and exact log directories.
2. NEVER assure accuracy if the user's topic is too vague, ambiguous, or missing required context (such as version, edition, OS, or exact error code). In that case, set "needsMoreDetails": true, keep "confidenceScore.overall" <= 5, and provide 2-4 crisp "clarifyingQuestions".
3. For "helpLinks", include ONLY official vendor documentation, official help articles, and official vendor YouTube channels (https:// URLs only, e.g., help.tableau.com, help.salesforce.com, developer.salesforce.com, trailhead.salesforce.com, youtube.com, man7.org, freedesktop.org, kubernetes.io, docs.docker.com). Never invent random blog links.
4. Provide a clean Mermaid "flowchart TD" diagram illustrating the topic's architecture and troubleshooting flow (no click/javascript directives, keep node labels short and quoted).
5. Always return valid JSON matching the required schema.`;

  const prompt = `Create a comprehensive, high-signal operational runbook:
- Product: ${req.product}
- Topic: ${req.topic}
- Target Environment / OS: ${req.environmentScope}
${req.extraContext ? `- Additional User Context: ${req.extraContext}` : ''}

CRITICAL REQUIREMENTS:
- Provide at least 5 comprehensive Core Features with detailed technical explanations.
- Provide at least 10 in-depth Key Takeaways covering architectural rules, security checkpoints, performance tuning, and operational best practices.
- Provide at least 6 to 10 practical CLI commands or API queries with exact syntax, realistic examples, and explanations.
- Provide detailed Limitations & Operational Gotchas with severity levels and expected behavior status.

Return strictly valid JSON with keys: summary, needsMoreDetails, clarifyingQuestions, confidenceScore {overall, clarity, grounding, completeness, rationale}, dependencies [{name, role, required}], features [{name, description}] (at least 5 items), keyTakeaways [string] (at least 10 items), limitations [{title, detail, severity}], expectedBehavior {status, summary}, commands [...] (at least 6 items), troubleshooting [...], logDirectories [...], helpLinks [...], mermaidDiagram.`;

  const exec = await executeWithFallback({
    provider,
    model: req.model,
    systemInstruction,
    prompt,
    useSearch: true,
    responseSchema: RUNBOOK_RESPONSE_SCHEMA,
    deps,
  });

  const parsed = safeParseJson<Record<string, unknown>>(exec.text);
  const now = new Date().toISOString();
  const id = `rb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const needsMoreDetails = Boolean(parsed.needsMoreDetails);
  const clarifyingQuestions = Array.isArray(parsed.clarifyingQuestions)
    ? parsed.clarifyingQuestions.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).slice(0, 5)
    : [];

  const combinedHelpLinks = sanitizeHelpLinks([
    ...(Array.isArray(parsed.helpLinks)
      ? (parsed.helpLinks as Array<{ title?: string; url?: string; sourceType?: 'official-doc' | 'help-article' | 'official-video' }>)
      : []),
    ...exec.groundingLinks.map((g) => ({ title: g.title, url: g.url })),
  ]);

  const rawCommands = Array.isArray(parsed.commands) ? parsed.commands : [];
  const commands = rawCommands.slice(0, 12).map((c, idx) => {
    const item = c as Record<string, unknown>;
    const osVal = String(item.os || req.environmentScope).toLowerCase();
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

  const rawTroubleshooting = Array.isArray(parsed.troubleshooting) ? parsed.troubleshooting : [];
  const troubleshooting = rawTroubleshooting.slice(0, 8).map((t, idx) => {
    const item = t as Record<string, unknown>;
    return {
      id: `${id}_ts_${idx + 1}`,
      symptom: String(item.symptom || `Issue ${idx + 1}`).slice(0, 200),
      probableCause: String(item.probableCause || '').slice(0, 300),
      steps: Array.isArray(item.steps)
        ? item.steps.filter((s): s is string => typeof s === 'string').slice(0, 8)
        : [],
      verificationCommand: item.verificationCommand ? String(item.verificationCommand).slice(0, 300) : undefined,
    };
  });

  const rawLogs = Array.isArray(parsed.logDirectories) ? parsed.logDirectories : [];
  const logDirectories = rawLogs.slice(0, 10).map((l, idx) => {
    const item = l as Record<string, unknown>;
    const osVal = String(item.os || req.environmentScope).toLowerCase();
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

  const expectedBehavior = {
    status: expectedStatus,
    summary: String(rawExpected?.summary || 'Standard expected platform behavior by design.').slice(0, 400),
  };

  const runbookBase: Runbook = {
    id,
    ownerId: 'guest',
    product: req.product.trim().slice(0, 80),
    topic: req.topic.trim().slice(0, 140),
    environmentScope: req.environmentScope,
    summary: String(parsed.summary || 'Summary unavailable.').slice(0, 1200),
    dependencies,
    features: features.slice(0, 6),
    keyTakeaways: keyTakeaways.slice(0, 12),
    limitations,
    expectedBehavior,
    commands,
    troubleshooting,
    logDirectories,
    helpLinks: combinedHelpLinks,
    mindMapBranches: [],
    mermaidDiagram: sanitizeMermaidCode(
      typeof parsed.mermaidDiagram === 'string' ? parsed.mermaidDiagram : undefined,
      req.product,
      req.topic
    ),
    confidenceScore: normalizeConfidenceScore(
      parsed.confidenceScore as Partial<ConfidenceScore> | undefined,
      needsMoreDetails
    ),
    needsMoreDetails,
    clarifyingQuestions,
    providerUsed: exec.meta.providerUsed,
    modelUsed: exec.meta.modelUsed,
    usedFallback: exec.meta.usedFallback,
    completedStepIds: [],
    createdAt: now,
    updatedAt: now,
  };

  runbookBase.mindMapBranches = buildMindMapFromRunbook(runbookBase);
  return runbookBase;
}

export async function runAssistantTurn(
  req: ChatRequestPayload,
  deps?: AiDeps
): Promise<AssistantStructuredReply> {
  const provider: ProviderId = req.provider || 'gemini';
  const isLogMode = req.mode === 'log-diagnosis';

  const systemInstruction = `You are an Enterprise Support & Troubleshooting Assistant inside Runbook Atlas.
Context:
- Active Product: ${req.runbookContext.product}
- Active Topic: ${req.runbookContext.topic}
- Environment: ${req.runbookContext.environmentScope}
- Known Log Directories: ${req.runbookContext.logDirectories.join(', ') || 'None specified'}

CRITICAL ACCURACY POLICY:
1. Keep explanations simple, direct, and actionable. Remove confusing filler.
2. NEVER assure accuracy if the user's question or pasted error log lacks sufficient information (missing stack trace, error code, version, or environment). If context is insufficient, explicitly state what is missing, set "needsMoreDetails": true, keep "confidenceScore.overall" <= 5, and list 2-3 specific "clarifyingQuestions".
3. ${
    isLogMode
      ? 'For raw error log diagnosis: identify (a) probable root cause, (b) exact log file/directory to verify, and (c) safe remediation commands.'
      : 'Answer the user question concisely with exact commands or steps when relevant.'
  }
4. Return strictly valid JSON with keys: answer, needsMoreDetails, clarifyingQuestions, confidenceScore {overall, clarity, grounding, completeness, rationale}.`;

  const historyText = req.history
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content.slice(0, 600)}`)
    .join('\n');

  const prompt = `${historyText ? `Recent conversation:\n${historyText}\n\n` : ''}${
    isLogMode ? 'Raw Error Log to Diagnose:\n' : 'User Question:\n'
  }${req.message}`;

  const exec = await executeWithFallback({
    provider,
    model: req.model,
    systemInstruction,
    prompt,
    useSearch: false,
    responseSchema: ASSISTANT_RESPONSE_SCHEMA,
    deps,
  });

  const parsed = safeParseJson<Record<string, unknown>>(exec.text);
  const needsMoreDetails = Boolean(parsed.needsMoreDetails);
  const clarifyingQuestions = Array.isArray(parsed.clarifyingQuestions)
    ? parsed.clarifyingQuestions.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).slice(0, 4)
    : [];

  return {
    answer: String(parsed.answer || 'No response generated.').slice(0, 4000),
    needsMoreDetails,
    clarifyingQuestions,
    confidenceScore: normalizeConfidenceScore(
      parsed.confidenceScore as Partial<ConfidenceScore> | undefined,
      needsMoreDetails
    ),
    providerUsed: exec.meta.providerUsed,
    modelUsed: exec.meta.modelUsed,
    usedFallback: exec.meta.usedFallback,
  };
}
