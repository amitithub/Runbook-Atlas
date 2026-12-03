import type {
  ConfidenceScore,
  EnvironmentScope,
  HelpLink,
  HelpLinkType,
  MindMapBranch,
  Runbook,
} from '../types';

/**
 * Auditable allowlist of corporate-trusted official documentation,
 * vendor knowledge base, and official video platforms (F-03).
 */
export const TRUSTED_DOC_DOMAINS: readonly string[] = [
  'help.tableau.com',
  'tableau.com',
  'help.salesforce.com',
  'developer.salesforce.com',
  'trailhead.salesforce.com',
  'architect.salesforce.com',
  'salesforce.com',
  'youtube.com',
  'youtu.be',
  'man7.org',
  'freedesktop.org',
  'docs.kernel.org',
  'kernel.org',
  'access.redhat.com',
  'docs.redhat.com',
  'ubuntu.com',
  'debian.org',
  'learn.microsoft.com',
  'docs.microsoft.com',
  'kubernetes.io',
  'docs.docker.com',
  'postgresql.org',
  'docs.aws.amazon.com',
  'cloud.google.com',
  'firebase.google.com',
  'docs.github.com',
  'developer.mozilla.org',
  'nginx.org',
  'redis.io',
  'apache.org',
  'python.org',
  'nodejs.org',
];

export function isTrustedUrl(rawUrl: string): { valid: boolean; domain: string; normalizedUrl: string } {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') {
      return { valid: false, domain: '', normalizedUrl: '' };
    }
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const matched = TRUSTED_DOC_DOMAINS.some(
      (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`)
    );
    if (!matched) {
      return { valid: false, domain: hostname, normalizedUrl: '' };
    }
    return { valid: true, domain: hostname, normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, domain: '', normalizedUrl: '' };
  }
}

export function inferHelpLinkType(url: string, fallback?: HelpLinkType): HelpLinkType {
  const lower = url.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return 'official-video';
  }
  if (lower.includes('trailhead.') || lower.includes('/article') || lower.includes('/knowledge')) {
    return 'help-article';
  }
  return fallback || 'official-doc';
}

export function sanitizeHelpLinks(
  links: Array<{ title?: string; url?: string; sourceType?: HelpLinkType }> | undefined
): HelpLink[] {
  if (!Array.isArray(links)) return [];
  const seen = new Set<string>();
  const result: HelpLink[] = [];

  for (const item of links) {
    if (!item?.url) continue;
    const check = isTrustedUrl(item.url);
    if (!check.valid || seen.has(check.normalizedUrl)) continue;
    seen.add(check.normalizedUrl);
    result.push({
      title: (item.title || check.domain).trim().slice(0, 140),
      url: check.normalizedUrl,
      sourceType: inferHelpLinkType(check.normalizedUrl, item.sourceType),
      domain: check.domain,
    });
  }
  return result.slice(0, 10);
}

/**
 * SSRF guard for custom OpenAI-compatible provider base URLs (F-08, F-15).
 * Allows public HTTPS endpoints only; blocks localhost, loopback, private IPv4/IPv6,
 * link-local metadata endpoints, and internal hostnames.
 */
export function isPublicSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '::' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80')
    ) {
      return false;
    }

    // Block private IPv4 ranges and cloud metadata IP
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const octets = ipv4Match.slice(1).map(Number);
      if (octets.some((o) => o < 0 || o > 255)) return false;
      const [a, b] = octets;
      if (a === 10) return false;
      if (a === 127) return false;
      if (a === 0) return false;
      if (a === 169 && b === 254) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 192 && b === 168) return false;
      if (a === 100 && b >= 64 && b <= 127) return false;
    }

    return host.includes('.');
  } catch {
    return false;
  }
}

/**
 * Calibrates 1-10 confidence score and enforces anti-hallucination ceiling
 * whenever context is insufficient (F-02).
 */
export function normalizeConfidenceScore(
  input: Partial<ConfidenceScore> | undefined,
  needsMoreDetails: boolean
): ConfidenceScore {
  const clamp = (val: unknown, fallback: number) => {
    const num = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
    return Math.max(1, Math.min(10, num));
  };

  const clarity = clamp(input?.clarity, needsMoreDetails ? 6 : 8);
  const grounding = clamp(input?.grounding, needsMoreDetails ? 4 : 8);
  const completeness = clamp(input?.completeness, needsMoreDetails ? 4 : 8);
  const rawOverall = clamp(
    input?.overall,
    Math.round((clarity + grounding + completeness) / 3)
  );

  // Never assure high accuracy when user context is insufficient
  const overall = needsMoreDetails ? Math.min(rawOverall, 5) : rawOverall;
  const rationale =
    (input?.rationale || '').trim() ||
    (needsMoreDetails
      ? 'Input lacks environment, version, or exact error context. Answer the clarifying questions before applying changes in production.'
      : 'Grounded in standard product architecture, operational commands, and official documentation.');

  return {
    overall,
    clarity,
    grounding,
    completeness,
    rationale: rationale.slice(0, 320),
  };
}

function escapeMermaidLabel(text: string): string {
  return text.replace(/["`<>[\]{}()]/g, '').replace(/\s+/g, ' ').trim().slice(0, 48);
}

/**
 * Cleans Mermaid diagram code and guarantees a valid, XSS-safe flowchart (F-06).
 */
export function sanitizeMermaidCode(rawCode: string | undefined, product: string, topic: string): string {
  const safeProduct = escapeMermaidLabel(product || 'Product');
  const safeTopic = escapeMermaidLabel(topic || 'Topic');
  const fallback = `flowchart TD
  A["${safeProduct}: ${safeTopic}"] --> B["Check Dependencies & Permissions"]
  B --> C{"Error or Bottleneck?"}
  C -- Yes --> D["Inspect Official Log Directories"]
  D --> E["Run Diagnostic Commands"]
  E --> F["Verify Recovery & Notify Customer"]
  C -- No --> G["Validate Configuration & Health"]`;

  if (!rawCode || typeof rawCode !== 'string') return fallback;

  const cleaned = rawCode
    .replace(/^```(?:mermaid)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .split('\n')
    // Block unsafe Mermaid click/javascript directives
    .filter((line) => !/^\s*(click|href)\b/i.test(line) && !/javascript:/i.test(line))
    .join('\n')
    .trim();

  if (!/^(flowchart|graph|sequenceDiagram|stateDiagram|mindmap)\b/i.test(cleaned)) {
    return fallback;
  }

  return cleaned.slice(0, 3000);
}

export function buildMindMapFromRunbook(runbook: Pick<
  Runbook,
  'dependencies' | 'features' | 'commands' | 'troubleshooting' | 'logDirectories' | 'limitations' | 'mindMapBranches'
>): MindMapBranch[] {
  if (Array.isArray(runbook.mindMapBranches) && runbook.mindMapBranches.length >= 3) {
    return runbook.mindMapBranches.slice(0, 6);
  }

  const branches: MindMapBranch[] = [];
  if (runbook.dependencies.length > 0) {
    branches.push({
      label: 'Dependencies',
      category: 'dependencies',
      children: runbook.dependencies.slice(0, 4).map((d) => d.name),
    });
  }
  if (runbook.features.length > 0) {
    branches.push({
      label: 'Core Features',
      category: 'features',
      children: runbook.features.slice(0, 4).map((f) => f.name),
    });
  }
  if (runbook.commands.length > 0) {
    branches.push({
      label: 'Key Commands',
      category: 'commands',
      children: runbook.commands.slice(0, 4).map((c) => c.title),
    });
  }
  if (runbook.troubleshooting.length > 0) {
    branches.push({
      label: 'Troubleshooting',
      category: 'troubleshooting',
      children: runbook.troubleshooting.slice(0, 4).map((t) => t.symptom),
    });
  }
  if (runbook.logDirectories.length > 0) {
    branches.push({
      label: 'Log Directories',
      category: 'logs',
      children: runbook.logDirectories.slice(0, 4).map((l) => l.path),
    });
  }
  if (runbook.limitations.length > 0) {
    branches.push({
      label: 'Limitations',
      category: 'limitations',
      children: runbook.limitations.slice(0, 4).map((l) => l.title),
    });
  }
  return branches;
}

export function buildMindMapMermaidCode(runbook: Pick<
  Runbook,
  'product' | 'topic' | 'dependencies' | 'features' | 'commands' | 'troubleshooting' | 'logDirectories' | 'limitations' | 'mindMapBranches'
>): string {
  const branches = buildMindMapFromRunbook(runbook);
  const sanitizeText = (txt: string) =>
    (txt || '').replace(/["'`\\()[\]{}:;<>|#]/g, ' ').replace(/\s+/g, ' ').trim();

  const safeTitle = sanitizeText(runbook.product || 'Runbook');
  const safeTopic = sanitizeText(runbook.topic || 'Atlas');

  const lines: string[] = [
    'flowchart TB',
    `  root["${safeTitle} - ${safeTopic}"]`
  ];

  let branchCounter = 0;
  for (const branch of branches) {
    branchCounter++;
    const bId = `b_${branchCounter}`;
    const branchLabel = sanitizeText(branch.label);
    if (!branchLabel) continue;
    lines.push(`  root --> ${bId}["${branchLabel}"]`);

    let childCounter = 0;
    for (const child of branch.children) {
      childCounter++;
      const cId = `c_${branchCounter}_${childCounter}`;
      const childLabel = sanitizeText(child).slice(0, 30);
      if (childLabel) {
        lines.push(`  ${bId} --> ${cId}["${childLabel}"]`);
      }
    }
  }

  return lines.join('\n');
}

/**
 * Replaces {{variable}} placeholders in Customer Email & Chat templates (F-07).
 */
export function interpolateTemplate(
  templateText: string,
  variables: Record<string, string>
): string {
  return templateText.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = variables[key];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : `[${key}]`;
  });
}

/**
 * Serializes a Runbook into a clean Markdown document for export (F-12).
 */
export function serializeRunbookToMarkdown(runbook: Runbook): string {
  const completedSet = new Set(runbook.completedStepIds || []);
  const lines: string[] = [
    `# ${runbook.product} — ${runbook.topic}`,
    '',
    `> **Environment:** ${runbook.environmentScope.toUpperCase()} | **Confidence Score:** ${runbook.confidenceScore.overall}/10 | **Source Model:** ${runbook.modelUsed}`,
    '',
    `## Executive Summary`,
    runbook.summary,
    '',
  ];

  if (runbook.needsMoreDetails && runbook.clarifyingQuestions.length > 0) {
    lines.push('## Clarifying Details Needed Before Applying');
    runbook.clarifyingQuestions.forEach((q) => lines.push(`- ${q}`));
    lines.push('');
  }

  if (runbook.dependencies.length > 0) {
    lines.push('## Dependencies');
    runbook.dependencies.forEach((d) =>
      lines.push(`- **${d.name}** (${d.required ? 'Required' : 'Optional'}): ${d.role}`)
    );
    lines.push('');
  }

  if (runbook.features.length > 0) {
    lines.push('## Core Features');
    runbook.features.forEach((f) => lines.push(`- **${f.name}**: ${f.description}`));
    lines.push('');
  }

  if (runbook.keyTakeaways.length > 0) {
    lines.push('## Key Takeaways');
    runbook.keyTakeaways.forEach((t) => lines.push(`- ${t}`));
    lines.push('');
  }

  if (runbook.limitations.length > 0) {
    lines.push('## Limitations & Gotchas');
    runbook.limitations.forEach((l) =>
      lines.push(`- **${l.title}** (${l.severity.toUpperCase()}): ${l.detail}`)
    );
    lines.push('');
  }

  if (runbook.commands.length > 0) {
    lines.push('## Syntax & Command Playbook');
    runbook.commands.forEach((c) => {
      lines.push(`### ${c.title} (${c.os})`);
      lines.push(c.explanation);
      lines.push('```bash');
      lines.push(`# Syntax: ${c.syntax}`);
      lines.push(c.example);
      lines.push('```');
      lines.push('');
    });
  }

  if (runbook.troubleshooting.length > 0) {
    lines.push('## Troubleshooting Checklist');
    runbook.troubleshooting.forEach((t) => {
      lines.push(`### ${t.symptom}`);
      lines.push(`*Probable cause:* ${t.probableCause}`);
      t.steps.forEach((step, idx) => {
        const stepId = `${t.id}-step-${idx}`;
        const mark = completedSet.has(stepId) ? 'x' : ' ';
        lines.push(`- [${mark}] ${step}`);
      });
      if (t.verificationCommand) {
        lines.push(`- Verification: \`${t.verificationCommand}\``);
      }
      lines.push('');
    });
  }

  if (runbook.logDirectories.length > 0) {
    lines.push('## Log Directories');
    runbook.logDirectories.forEach((l) => {
      lines.push(`- \`${l.path}\` (${l.os}) — ${l.purpose} | Files: ${l.keyFiles.join(', ')}`);
    });
    lines.push('');
  }

  if (runbook.mermaidDiagram) {
    lines.push('## Flow Diagram (Mermaid)');
    lines.push('```mermaid');
    lines.push(runbook.mermaidDiagram);
    lines.push('```');
    lines.push('');
  }

  if (runbook.helpLinks.length > 0) {
    lines.push('## Trusted Documentation & Official Videos');
    runbook.helpLinks.forEach((h) => {
      lines.push(`- [${h.title}](${h.url}) (${h.sourceType} · ${h.domain})`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

export function createBlankRunbook(
  ownerId: string,
  product = 'Salesforce CRM',
  topic = 'New Operational Runbook',
  environmentScope: EnvironmentScope = 'all'
): Runbook {
  const now = new Date().toISOString();
  const id = `rb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return {
    id,
    ownerId,
    product,
    topic,
    environmentScope,
    summary: 'Add a short, plain-language summary focusing strictly on essential operational context.',
    dependencies: [{ name: 'Core Platform Access', role: 'Admin or operator role required', required: true }],
    features: [{ name: 'Primary Capability', description: 'Describe the main operational function.' }],
    keyTakeaways: ['Capture the highest-priority rule or behavior every engineer should know.'],
    limitations: [{ title: 'Platform Limit', detail: 'Document key quota or architectural boundaries.', severity: 'medium' }],
    commands: [
      {
        id: `${id}_cmd_1`,
        title: 'Status Verification',
        syntax: 'cli-tool status --target <env>',
        example: 'cli-tool status --target production',
        explanation: 'Checks current operational health before making changes.',
        os: environmentScope,
      },
    ],
    troubleshooting: [
      {
        id: `${id}_ts_1`,
        symptom: 'Operation fails or times out',
        probableCause: 'Missing permission, expired token, or upstream limit reached.',
        steps: [
          'Verify active user permissions and session token validity.',
          'Inspect primary diagnostic logs for exact error codes.',
        ],
      },
    ],
    logDirectories: [
      {
        id: `${id}_log_1`,
        path: '/var/log/service/',
        os: environmentScope,
        purpose: 'Primary runtime diagnostic output.',
        keyFiles: ['service.log', 'error.log'],
      },
    ],
    helpLinks: [],
    expectedBehavior: {
      status: 'by-design',
      summary: 'This behavior is intended by design within current product architecture specifications.',
    },
    mindMapBranches: [],
    mermaidDiagram: sanitizeMermaidCode('', product, topic),
    confidenceScore: {
      overall: 8,
      clarity: 8,
      grounding: 8,
      completeness: 8,
      rationale: 'Manually authored enterprise runbook.',
    },
    needsMoreDetails: false,
    clarifyingQuestions: [],
    providerUsed: 'manual',
    modelUsed: 'manual-entry',
    usedFallback: false,
    completedStepIds: [],
    createdAt: now,
    updatedAt: now,
  };
}
