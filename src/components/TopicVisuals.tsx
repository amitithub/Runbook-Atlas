import React, { useEffect, useId, useMemo, useState } from 'react';
import mermaid from 'mermaid';
import { Check, Copy, Download, GitBranch } from 'lucide-react';
import type { Runbook } from '../types';
import { sanitizeMermaidCode } from '../utils/runbookUtils';

interface TopicVisualsProps {
  runbook: Runbook;
  theme: 'light' | 'dark';
}

export const TopicVisuals: React.FC<TopicVisualsProps> = ({ runbook, theme }) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [svgPreviewUrl, setSvgPreviewUrl] = useState<string>('');
  const [renderError, setRenderError] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const uniqueId = useId().replace(/[^a-zA-Z0-9]/g, '');

  const safeMermaid = useMemo(
    () => sanitizeMermaidCode(runbook.mermaidDiagram, runbook.product, runbook.topic),
    [runbook.mermaidDiagram, runbook.product, runbook.topic]
  );

  useEffect(() => {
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
        const renderId = `mm_flow_${uniqueId}_${Date.now()}`;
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
  }, [safeMermaid, theme, uniqueId]);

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

  return (
    <section
      id="sec-visuals"
      className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900/60 p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-950/65 text-blue-600 dark:text-blue-400">
            <GitBranch className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Visual Architecture &amp; Flow Diagram
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Interactive flowchart for {runbook.product} — {runbook.topic}.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMermaid}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode ? 'Copied Code' : 'Copy Mermaid Code'}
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
      </div>

      <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50/70 dark:bg-slate-950/60 p-4 overflow-auto max-h-[380px] flex items-center justify-center">
        {renderError ? (
          <div className="text-sm text-amber-700 dark:text-amber-400 space-y-2 max-w-xl">
            <p className="font-medium">Flowchart syntax fallback active</p>
            <pre className="text-xs font-mono p-3 rounded bg-slate-100 dark:bg-slate-900 overflow-x-auto">
              {safeMermaid}
            </pre>
          </div>
        ) : svgPreviewUrl ? (
          <img
            src={svgPreviewUrl}
            alt={`Flowchart diagram for ${runbook.product}: ${runbook.topic}`}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[320px] object-contain h-auto"
          />
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">Rendering flowchart diagram...</p>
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
    </section>
  );
};
