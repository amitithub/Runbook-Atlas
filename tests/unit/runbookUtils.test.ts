import { describe, expect, it } from 'vitest';
import {
  buildMindMapFromRunbook,
  buildOfflineFallbackRunbook,
  buildRunbookFromKnowledgeEntry,
  convertFlowchartDirection,
  createBlankRunbook,
  findBestKnowledgeMatch,
  findBestRunbookMatch,
  formatKnowledgeAssistantAnswer,
  interpolateTemplate,
  isPublicSafeHttpsUrl,
  isTrustedUrl,
  normalizeConfidenceScore,
  sanitizeHelpLinks,
  sanitizeMermaidCode,
  serializeRunbookToMarkdown,
} from '../../src/utils/runbookUtils';
import { SEED_RUNBOOKS } from '../../src/data/seedData';
import type { KnowledgeEntry } from '../../src/types';

describe('F-03 Trusted Official URL Guard', () => {
  it('accepts official HTTPS Tableau, Salesforce, Linux, and YouTube links', () => {
    expect(isTrustedUrl('https://help.tableau.com/current/tableau-next/en-us/index.html').valid).toBe(true);
    expect(isTrustedUrl('https://help.salesforce.com/s/articleView?id=sf.flow.htm').valid).toBe(true);
    expect(isTrustedUrl('https://www.youtube.com/@SalesforceAdmins').valid).toBe(true);
    expect(isTrustedUrl('https://man7.org/linux/man-pages/man1/journalctl.1.html').valid).toBe(true);
  });

  it('rejects HTTP, javascript:, data:, and untrusted domains', () => {
    expect(isTrustedUrl('http://help.salesforce.com/s/').valid).toBe(false);
    expect(isTrustedUrl('javascript:alert(1)').valid).toBe(false);
    expect(isTrustedUrl('data:text/html,<script>alert(1)</script>').valid).toBe(false);
    expect(isTrustedUrl('https://random-untrusted-blog.example.com/tableau').valid).toBe(false);
  });

  it('deduplicates and categorizes trusted links cleanly', () => {
    const cleaned = sanitizeHelpLinks([
      { title: 'Tableau Next Docs', url: 'https://help.tableau.com/current/tableau-next/en-us/index.html' },
      { title: 'Duplicate', url: 'https://help.tableau.com/current/tableau-next/en-us/index.html' },
      { title: 'Bad Site', url: 'https://malicious.example.org/phish' },
      { title: 'Official Video', url: 'https://www.youtube.com/@tableau' },
    ]);
    expect(cleaned).toHaveLength(2);
    expect(cleaned[0].sourceType).toBe('official-doc');
    expect(cleaned[1].sourceType).toBe('official-video');
  });
});

describe('F-08 / F-15 SSRF Protection for Custom Providers', () => {
  it('allows public HTTPS endpoints', () => {
    expect(isPublicSafeHttpsUrl('https://openrouter.ai/api/v1')).toBe(true);
    expect(isPublicSafeHttpsUrl('https://api.groq.com/openai/v1')).toBe(true);
  });

  it('blocks HTTP, localhost, loopback, private RFC1918, and cloud metadata IPs', () => {
    expect(isPublicSafeHttpsUrl('http://openrouter.ai/api/v1')).toBe(false);
    expect(isPublicSafeHttpsUrl('https://localhost:8080/v1')).toBe(false);
    expect(isPublicSafeHttpsUrl('https://127.0.0.1/v1')).toBe(false);
    expect(isPublicSafeHttpsUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isPublicSafeHttpsUrl('https://10.0.0.5/v1')).toBe(false);
    expect(isPublicSafeHttpsUrl('https://192.168.1.10/v1')).toBe(false);
    expect(isPublicSafeHttpsUrl('https://172.16.0.1/v1')).toBe(false);
    expect(isPublicSafeHttpsUrl('https://[::1]/v1')).toBe(false);
    expect(isPublicSafeHttpsUrl('https://service.internal/v1')).toBe(false);
  });
});

describe('F-02 Confidence Scoring & Anti-Hallucination Gate', () => {
  it('caps overall score to <= 5 whenever needsMoreDetails is true', () => {
    const score = normalizeConfidenceScore(
      { overall: 9, clarity: 9, grounding: 8, completeness: 9, rationale: 'Overconfident model' },
      true
    );
    expect(score.overall).toBeLessThanOrEqual(5);
  });

  it('clamps valid scores strictly within 1..10', () => {
    const high = normalizeConfidenceScore({ overall: 99, clarity: 12, grounding: 0, completeness: 7 }, false);
    expect(high.overall).toBe(10);
    expect(high.clarity).toBe(10);
    expect(high.grounding).toBe(1);
    expect(high.completeness).toBe(7);
  });
});

describe('F-06 Mermaid Sanitizer & Mind Map Builder', () => {
  it('strips code fences and dangerous click/javascript directives', () => {
    const dirty = '```mermaid\nflowchart TD\nA["Start"] --> B["End"]\nclick A javascript:alert(1)\n```';
    const clean = sanitizeMermaidCode(dirty, 'Tableau Next', 'Permissions');
    expect(clean).toContain('flowchart TD');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('click A');
  });

  it('builds structured mind map branches from any runbook', () => {
    const blank = createBlankRunbook('u1', 'Data 360', 'Zero-Copy');
    const branches = buildMindMapFromRunbook(blank);
    expect(branches.length).toBeGreaterThanOrEqual(4);
    expect(branches.some((b) => b.category === 'dependencies')).toBe(true);
  });
});

describe('F-07 Customer Template Interpolation & F-12 Markdown Export', () => {
  it('interpolates email and chat variables safely', () => {
    const out = interpolateTemplate('Hi {{customer_name}}, regarding {{product}} ({{ticket_id}}).', {
      customer_name: 'Priya',
      product: 'Tableau Next',
      ticket_id: 'CASE-100',
    });
    expect(out).toBe('Hi Priya, regarding Tableau Next (CASE-100).');
  });

  it('exports runbook with checked and unchecked troubleshooting steps to Markdown', () => {
    const rb = {
      ...SEED_RUNBOOKS[0],
      completedStepIds: [`${SEED_RUNBOOKS[0].troubleshooting[0].id}-step-0`],
    };
    const md = serializeRunbookToMarkdown(rb);
    expect(md).toContain('# Tableau Next');
    expect(md).toContain('- [x] ');
    expect(md).toContain('- [ ] ');
    expect(md).toContain('```mermaid');
  });
});

describe('Knowledge Base Retrieval, Offline Fallback & Diagram Direction', () => {
  const sampleKb: KnowledgeEntry[] = [
    {
      id: 'kn_1',
      ownerId: 'guest',
      topicName: 'Tableau Next Workspace Permissions',
      helpArticleUrl: 'https://help.tableau.com/',
      commandsText: '# Auth Check\nsf org login web --alias prod\nsf data query --query "SELECT Id FROM PermissionSetAssignment"',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    },
    {
      id: 'kn_2',
      ownerId: 'guest',
      topicName: 'Salesforce Flow Governor Limits Triage',
      helpArticleUrl: 'https://help.salesforce.com/s/',
      commandsText: 'sf apex run --file checkLimits.apex',
      createdAt: '2026-12-01T10:30:00.000Z',
      updatedAt: '2026-12-01T10:30:00.000Z',
    },
  ];

  it('matches relevant KB entry by topic or query without false product-only collisions', () => {
    const match = findBestKnowledgeMatch(sampleKb, {
      product: 'Tableau Next',
      topic: 'Workspace Permissions',
    });
    expect(match?.id).toBe('kn_1');

    const queryMatch = findBestKnowledgeMatch(sampleKb, {
      product: 'Salesforce CRM',
      topic: 'Flow',
      queryText: 'Help troubleshoot Flow Governor Limits',
    });
    expect(queryMatch?.id).toBe('kn_2');

    // Unrelated topic on the same product must NOT falsely match kn_1
    const unrelated = findBestKnowledgeMatch(sampleKb, {
      product: 'Tableau Next',
      topic: 'SSL Certificate Rotation',
    });
    expect(unrelated).toBeNull();
  });

  it('builds a complete runbook and assistant answer directly from KB', () => {
    const rb = buildRunbookFromKnowledgeEntry(sampleKb[0], {
      product: 'Tableau Next',
      topic: 'Workspace Permissions',
      environmentScope: 'mac',
      ownerId: 'guest',
    });
    expect(rb.providerUsed).toBe('knowledge-base');
    expect(rb.modelUsed).toBe('local-kb-retrieval');
    expect(rb.commands[0]?.title).toBe('Auth Check');
    expect(rb.mermaidDiagram).toContain('flowchart LR');

    const reply = formatKnowledgeAssistantAnswer(sampleKb[0], 'How to check permissions?');
    expect(reply).toContain('Tableau Next Workspace Permissions');
    expect(reply).toContain('https://help.tableau.com/');
  });

  it('matches saved/seed runbooks and builds offline fallback blueprints cleanly', () => {
    const seedMatch = findBestRunbookMatch(SEED_RUNBOOKS, {
      product: 'Linux',
      topic: 'systemd Service Crashes & Journalctl Root-Cause Triage',
    });
    expect(seedMatch?.id).toBe('seed_linux_systemd');

    const offline = buildOfflineFallbackRunbook({
      product: 'Kubernetes',
      topic: 'CrashLoopBackOff',
      environmentScope: 'linux',
      ownerId: 'guest',
    });
    expect(offline.providerUsed).toBe('local-catalog');
    expect(offline.mermaidDiagram).toContain('flowchart LR');
  });

  it('converts flowchart direction between TD and LR cleanly', () => {
    expect(convertFlowchartDirection('flowchart TD\nA --> B', 'LR')).toBe('flowchart LR\nA --> B');
    expect(convertFlowchartDirection('graph TD\nA --> B', 'LR')).toBe('flowchart LR\nA --> B');
    expect(convertFlowchartDirection('sequenceDiagram\nA->>B: Hi', 'LR')).toBe('sequenceDiagram\nA->>B: Hi');
  });
});
