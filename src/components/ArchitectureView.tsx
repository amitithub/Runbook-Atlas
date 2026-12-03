import React, { useState } from 'react';
import { ArrowRight, Play, ShieldCheck, Zap } from 'lucide-react';
import { FEATURE_REGISTRY } from '../data/seedData';

interface ArchNode {
  id: string;
  label: string;
  layer: string;
  role: string;
  securityNote: string;
}

const ARCH_NODES: ArchNode[] = [
  {
    id: 'client',
    label: 'Client SPA (Desktop / Mobile / GitHub Pages)',
    layer: 'Presentation',
    role: 'React 19 + TypeScript workspace hosting Runbook CRUD, Mind Map & Mermaid diagrams, Customer Templates CRUD, and Slide-Over Assistant.',
    securityNote: 'Safe React bindings only; zero raw API secrets stored in localStorage or client bundles.',
  },
  {
    id: 'firebase',
    label: 'Firebase Auth + Cloud Firestore',
    layer: 'Cross-Device Sync',
    role: 'Google Email Sign-In synchronizes user Runbooks, Templates, and Troubleshooting Checklists across desktop and mobile browsers in real time.',
    securityNote: 'Owner-only Firestore rules enforce email_verified, strict schema keys, immutable ownerId, and server timestamps.',
  },
  {
    id: 'gateway',
    label: 'Express Security Gateway (/api/*)',
    layer: 'API Layer',
    role: 'Validates all payloads via Zod schemas, enforces per-IP sliding-window rate limits, strips x-powered-by, and guards against SSRF.',
    securityNote: 'All provider API keys live exclusively in server process.env (Settings > Secrets).',
  },
  {
    id: 'router',
    label: 'Multi-Provider AI Router',
    layer: 'Orchestration',
    role: 'Routes requests to Gemini free tier (default), OpenRouter, or a public HTTPS OpenAI-compatible provider based on server Secrets.',
    securityNote: 'Blocks private IPv4/IPv6, localhost, and cloud metadata IPs on custom endpoints.',
  },
  {
    id: 'primary',
    label: 'Primary Free Model (gemini-4-hydrogen)',
    layer: 'Upstream AI',
    role: 'Generates structured runbooks with Google Search grounding and contextual Q&A / error log diagnosis.',
    securityNote: 'Returns grounded reference URLs filtered against the trusted corporate domain allowlist.',
  },
  {
    id: 'fallback',
    label: 'Rate-Limit Fallback (gemini-3.1-flash-lite)',
    layer: 'Resilience',
    role: 'Triggered automatically after 350ms backoff whenever upstream returns HTTP 429 (RESOURCE_EXHAUSTED) or 503.',
    securityNote: 'Explicitly reports fallback status to the UI—never masks failures with fake hardcoded answers.',
  },
  {
    id: 'gate',
    label: 'Trusted URL & 1–10 Confidence Gate',
    layer: 'Post-Processing',
    role: 'Sanitizes all official doc/video links (https:// allowlist), sanitizes Mermaid code, and caps confidence <= 5/10 if context is insufficient.',
    securityNote: 'Prevents javascript:/data: injection and blocks overconfident answers when details are missing.',
  },
];

const STANDARD_FLOW = ['client', 'gateway', 'router', 'primary', 'gate', 'firebase'];
const FALLBACK_FLOW = ['client', 'gateway', 'router', 'primary', 'fallback', 'gate', 'firebase'];

export const ArchitectureView: React.FC = () => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('gateway');
  const [activeFlow, setActiveFlow] = useState<'none' | 'standard' | 'fallback'>('none');
  const [stepIdx, setStepIdx] = useState<number>(-1);

  const runSimulation = (mode: 'standard' | 'fallback') => {
    const seq = mode === 'standard' ? STANDARD_FLOW : FALLBACK_FLOW;
    setActiveFlow(mode);
    setStepIdx(0);
    setSelectedNodeId(seq[0]);

    seq.forEach((nodeId, idx) => {
      if (idx === 0) return;
      setTimeout(() => {
        setStepIdx(idx);
        setSelectedNodeId(nodeId);
      }, idx * 450);
    });
  };

  const currentSeq = activeFlow === 'fallback' ? FALLBACK_FLOW : STANDARD_FLOW;
  const highlightedIds = new Set(stepIdx >= 0 ? currentSeq.slice(0, stepIdx + 1) : []);
  const selectedNode = ARCH_NODES.find((n) => n.id === selectedNodeId) || ARCH_NODES[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            System Architecture &amp; Request Flow
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Inspect every component, trace the free-tier 429 rate-limit fallback path, and browse the numbered feature registry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runSimulation('standard')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            Simulate 200 OK Flow
          </button>
          <button
            type="button"
            onClick={() => runSimulation('fallback')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            Simulate 429 Fallback
          </button>
        </div>
      </div>

      {/* Interactive Node Grid + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-3">
          {ARCH_NODES.map((node, index) => {
            const isSelected = node.id === selectedNodeId;
            const isActiveInFlow = highlightedIds.has(node.id);
            return (
              <div key={node.id} className="space-y-2">
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`w-full text-left p-4 rounded-lg border transition-all flex items-center justify-between gap-4 ${
                    isSelected
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                      : isActiveInFlow
                      ? 'border-emerald-500 dark:border-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-0.5">
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {String(index + 1).padStart(2, '0')} · {node.layer}
                    </span>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {node.label}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-lg p-5 bg-slate-50/60 dark:bg-slate-900/60 space-y-4 lg:sticky lg:top-6">
          <div>
            <p className="text-xs font-mono text-blue-700 dark:text-blue-400">
              Layer: {selectedNode.layer}
            </p>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">
              {selectedNode.label}
            </h2>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {selectedNode.role}
          </p>
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Enterprise Security Control
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {selectedNode.securityNote}
            </p>
          </div>
          {activeFlow !== 'none' && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-600 dark:text-slate-400">
              Active Trace: {activeFlow === 'fallback' ? '429 Rate-Limit Fallback Path' : 'Standard 200 OK Path'} (Step{' '}
              {Math.min(stepIdx + 1, currentSeq.length)}/{currentSeq.length})
            </div>
          )}
        </div>
      </div>

      {/* Numbered Feature Specification Registry (F-01 to F-15) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Numbered Feature Registry (F-01 – F-15)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Reference these permanent feature IDs when tracking tickets, tests, and future enhancements.
          </p>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Feature</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Scope</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {FEATURE_REGISTRY.map((feat) => (
                <tr key={feat.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                    {feat.id}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {feat.name}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {feat.category}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{feat.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
