import React, { useEffect, useId, useMemo, useState } from 'react';
import mermaid from 'mermaid';
import { Check, Copy, Download, GitBranch, Network } from 'lucide-react';
import type { MindMapBranch, Runbook } from '../types';
import { buildMindMapFromRunbook, sanitizeMermaidCode } from '../utils/runbookUtils';

interface TopicVisualsProps {
  runbook: Runbook;
  theme: 'light' | 'dark';
  onJumpToSection?: (sectionId: string) => void;
}

const CATEGORY_TO_SECTION: Record<MindMapBranch['category'], string> = {
  dependencies: 'sec-dependencies',
  features: 'sec-features',
  commands: 'sec-commands',
  troubleshooting: 'sec-troubleshooting',
  logs: 'sec-logs',
  limitations: 'sec-limitations',
};

export const TopicVisuals: React.FC<TopicVisualsProps> = ({ runbook, theme, onJumpToSection }) => {
  const [activeTab, setActiveTab] = useState<'mindmap' | 'mermaid'>('mindmap');
  const [selectedBranchIdx, setSelectedBranchIdx] = useState<number>(0);
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [svgPreviewUrl, setSvgPreviewUrl] = useState<string>('');
  const [renderError, setRenderError] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const uniqueId = useId().replace(/[^a-zA-Z0-9]/g, '');

  const branches = useMemo(() => buildMindMapFromRunbook(runbook), [runbook]);
  const safeMermaid = useMemo(
    () => sanitizeMermaidCode(runbook.mermaidDiagram, runbook.product, runbook.topic),
    [runbook.mermaidDiagram, runbook.product, runbook.topic]
  );

  useEffect(() => {
    setSelectedBranchIdx(0);
  }, [runbook.id]);

  useEffect(() => {
    if (activeTab !== 'mermaid') return;
    let cancelled = false;
    let createdUrl = '';

    async function renderDiagram() {
      try {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: theme === 'dark' ? 'dark' : 'default',
          fontFamily: 'Public Sans, sans-serif',
          flowchart: { curve: 'basis', htmlLabels: false },
        });
        const renderId = `mmd_${uniqueId}_${Date.now()}`;
        const { svg } = await mermaid.render(renderId, safeMermaid);
        if (!cancelled) {
          const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
          createdUrl = URL.createObjectURL(blob);
          setSvgMarkup(svg);
          setSvgPreviewUrl(createdUrl);
          setRenderError('');
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : 'Unable to render Mermaid diagram.');
          setSvgMarkup('');
          setSvgPreviewUrl('');
        }
      }
    }

    void renderDiagram();
    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activeTab, safeMermaid, theme, uniqueId]);

  const handleCopyMermaid = async () => {
    try {
      await navigator.clipboard.writeText(safeMermaid);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${runbook.product}-${runbook.topic}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 60) + '-flow.svg';
    link.click();
    URL.revokeObjectURL(url);
  };

  const activeBranch = branches[selectedBranchIdx] || branches[0];

  return (
    <section
      id="sec-visuals"
      className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900/60 p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Visual Topic Map &amp; Flow Diagram
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Explore dependencies and troubleshooting flow visually without reading long prose.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
          <button
            type="button"
            onClick={() => setActiveTab('mindmap')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'mindmap'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            Mind Map
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mermaid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'mermaid'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            Mermaid Flowchart
          </button>
        </div>
      </div>

      {activeTab === 'mindmap' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/40 rounded-md p-4">
                <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                  Core Topic
                </p>
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {runbook.product}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                  {runbook.topic}
                </p>
              </div>

              <div className="pl-4 border-l border-slate-200 dark:border-slate-800 space-y-2">
                {branches.map((branch, idx) => {
                  const isSelected = idx === selectedBranchIdx;
                  return (
                    <button
                      key={`${branch.category}-${idx}`}
                      type="button"
                      onClick={() => setSelectedBranchIdx(idx)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-md border transition-colors flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'border-blue-600 dark:border-blue-500 bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="text-sm font-medium">{branch.label}</span>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {branch.children.length} nodes
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-md p-5 bg-slate-50/50 dark:bg-slate-950/40 space-y-4">
              {activeBranch ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {runbook.product} / Branch
                      </p>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {activeBranch.label}
                      </h3>
                    </div>
                    {onJumpToSection && (
                      <button
                        type="button"
                        onClick={() => onJumpToSection(CATEGORY_TO_SECTION[activeBranch.category])}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                      >
                        Jump to details
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeBranch.children.map((leaf, i) => (
                      <div
                        key={i}
                        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-md px-3.5 py-3 text-sm text-slate-800 dark:text-slate-200"
                      >
                        <span className="text-xs font-mono tabular-nums text-slate-400 mr-2">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="break-words">{leaf}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Add dependencies, commands, or troubleshooting items to populate the mind map.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleCopyMermaid}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied Mermaid' : 'Copy Mermaid Code'}
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              disabled={!svgMarkup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export SVG
            </button>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50/70 dark:bg-slate-950/60 p-4 overflow-x-auto min-h-[220px] flex items-center justify-center">
            {renderError ? (
              <div className="text-sm text-amber-700 dark:text-amber-400 space-y-2 max-w-xl">
                <p className="font-medium">Mermaid syntax fallback active</p>
                <pre className="text-xs font-mono p-3 rounded bg-slate-100 dark:bg-slate-900 overflow-x-auto">
                  {safeMermaid}
                </pre>
              </div>
            ) : svgPreviewUrl ? (
              <img
                src={svgPreviewUrl}
                alt={`Flowchart diagram for ${runbook.product}: ${runbook.topic}`}
                referrerPolicy="no-referrer"
                className="max-w-full h-auto"
              />
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">Rendering flowchart...</p>
            )}
          </div>

          <details className="text-xs text-slate-600 dark:text-slate-400">
            <summary className="cursor-pointer hover:text-slate-900 dark:hover:text-slate-200 font-medium">
              View Mermaid source definition
            </summary>
            <pre className="mt-2 p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto text-slate-800 dark:text-slate-200">
              {safeMermaid}
            </pre>
          </details>
        </div>
      )}
    </section>
  );
};
