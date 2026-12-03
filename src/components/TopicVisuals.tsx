import React, { useEffect, useId, useMemo, useState } from 'react';
import mermaid from 'mermaid';
import {
  Check,
  Copy,
  Download,
  GitBranch,
  Maximize2,
  Minimize2,
  Network,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { MindMapBranch, Runbook } from '../types';
import {
  buildMindMapFromRunbook,
  convertFlowchartDirection,
  sanitizeMermaidCode,
} from '../utils/runbookUtils';

interface TopicVisualsProps {
  runbook: Runbook;
  theme: 'light' | 'dark';
}

const BRANCH_ACCENTS: Record<MindMapBranch['category'], string> = {
  dependencies: 'border-l-blue-600 dark:border-l-blue-400',
  features: 'border-l-emerald-600 dark:border-l-emerald-400',
  commands: 'border-l-indigo-600 dark:border-l-indigo-400',
  troubleshooting: 'border-l-amber-600 dark:border-l-amber-400',
  logs: 'border-l-cyan-600 dark:border-l-cyan-400',
  limitations: 'border-l-rose-600 dark:border-l-rose-400',
};

export const TopicVisuals: React.FC<TopicVisualsProps> = ({ runbook, theme }) => {
  const [viewMode, setViewMode] = useState<'flow' | 'map'>('flow');
  const [direction, setDirection] = useState<'LR' | 'TD'>('LR');
  const [zoom, setZoom] = useState<number>(100);
  const [expanded, setExpanded] = useState(false);

  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [svgPreviewUrl, setSvgPreviewUrl] = useState<string>('');
  const [renderError, setRenderError] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const uniqueId = useId().replace(/[^a-zA-Z0-9]/g, '');

  const safeMermaid = useMemo(() => {
    const cleaned = sanitizeMermaidCode(runbook.mermaidDiagram, runbook.product, runbook.topic);
    return convertFlowchartDirection(cleaned, direction);
  }, [runbook.mermaidDiagram, runbook.product, runbook.topic, direction]);

  const branches = useMemo(() => buildMindMapFromRunbook(runbook), [runbook]);

  useEffect(() => {
    let cancelled = false;
    let createdUrl = '';

    async function renderDiagram() {
      try {
        const isDark = theme === 'dark';
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          fontFamily: 'Public Sans, ui-sans-serif, system-ui, sans-serif',
          themeVariables: isDark
            ? {
                background: '#090f1d',
                primaryColor: '#1e293b',
                primaryTextColor: '#f1f5f9',
                primaryBorderColor: '#475569',
                secondaryColor: '#0f172a',
                tertiaryColor: '#172554',
                lineColor: '#60a5fa',
                edgeLabelBackground: '#0f172a',
                fontSize: '12px',
              }
            : {
                background: '#f8fafc',
                primaryColor: '#ffffff',
                primaryTextColor: '#0f172a',
                primaryBorderColor: '#cbd5e1',
                secondaryColor: '#f1f5f9',
                tertiaryColor: '#eff6ff',
                lineColor: '#1d4ed8',
                edgeLabelBackground: '#ffffff',
                fontSize: '12px',
              },
          flowchart: {
            curve: 'basis',
            htmlLabels: false,
            nodeSpacing: 24,
            rankSpacing: 34,
            padding: 10,
            useMaxWidth: false,
          },
        });

        const renderId = `mm_flow_${uniqueId}_${Date.now()}`;
        const { svg } = await mermaid.render(renderId, safeMermaid);
        if (!cancelled) {
          // Ensure explicit pixel width/height on the SVG root so blob <img> never collapses to 0px in flex containers
          let sizedSvg = svg;
          const vbMatch = svg.match(/viewBox=["'][\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)["']/i);
          if (vbMatch) {
            const vbW = Math.max(120, Math.ceil(Number(vbMatch[1])));
            const vbH = Math.max(80, Math.ceil(Number(vbMatch[2])));
            sizedSvg = svg.replace(/<svg\b([^>]*)>/i, (_full, attrs: string) => {
              const cleanedAttrs = attrs
                .replace(/\swidth=["'][^"']*["']/gi, '')
                .replace(/\sheight=["'][^"']*["']/gi, '');
              return `<svg${cleanedAttrs} width="${vbW}" height="${vbH}">`;
            });
          }

          const blob = new Blob([sizedSvg], { type: 'image/svg+xml;charset=utf-8' });
          createdUrl = URL.createObjectURL(blob);
          setSvgMarkup(sizedSvg);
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

  const stageHeightClass = expanded ? 'h-[400px]' : 'h-[235px]';
  const imageMaxHeightPx = expanded ? 360 : 200;

  return (
    <section
      id="sec-visuals"
      className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900/60 p-5 space-y-4"
    >
      {/* Header & Compact Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-md bg-blue-50 dark:bg-blue-950/65 text-blue-700 dark:text-blue-400 shrink-0">
            <GitBranch className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              Visual Architecture &amp; Flow Diagram
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {runbook.product} — {runbook.topic}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {/* View Mode Switcher */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md text-xs">
            <button
              type="button"
              onClick={() => setViewMode('flow')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-medium transition-colors ${
                viewMode === 'flow'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <GitBranch className="w-3 h-3" />
              Flow
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-medium transition-colors ${
                viewMode === 'map'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Network className="w-3 h-3" />
              Topic Map
            </button>
          </div>

          {viewMode === 'flow' && (
            <>
              {/* Direction Toggle */}
              <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md text-xs">
                <button
                  type="button"
                  onClick={() => setDirection('LR')}
                  className={`px-2 py-1 rounded font-medium transition-colors ${
                    direction === 'LR'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                  title="Compact horizontal layout"
                >
                  Horizontal
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('TD')}
                  className={`px-2 py-1 rounded font-medium transition-colors ${
                    direction === 'TD'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                  title="Top-down layout"
                >
                  Vertical
                </button>
              </div>

              {/* Zoom & Expand Controls */}
              <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900 text-xs">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(70, z - 15))}
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  aria-label="Zoom out diagram"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(100)}
                  className="px-2 py-1 font-mono tabular-nums text-[11px] text-slate-700 dark:text-slate-300 border-x border-slate-200 dark:border-slate-700"
                  title="Reset zoom"
                >
                  {zoom}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(160, z + 15))}
                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  aria-label="Zoom in diagram"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                title={expanded ? 'Compact height' : 'Expand height'}
                aria-label={expanded ? 'Compact diagram height' : 'Expand diagram height'}
              >
                {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={handleCopyMermaid}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Copied' : 'Mermaid'}
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                disabled={!svgMarkup}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                SVG
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Visual Viewport */}
      {viewMode === 'flow' ? (
        <div
          className={`border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50 dark:bg-[#090f1d] bg-[radial-gradient(#cbd5e1_0.75px,transparent_0.75px)] dark:bg-[radial-gradient(#1e293b_0.75px,transparent_0.75px)] [background-size:14px_14px] p-4 overflow-auto ${stageHeightClass} flex items-center justify-center transition-[height] duration-200`}
        >
          {renderError ? (
            <div className="text-sm text-amber-700 dark:text-amber-400 space-y-2 max-w-xl">
              <p className="font-medium">Flowchart syntax fallback active</p>
              <pre className="text-xs font-mono p-3 rounded bg-slate-100 dark:bg-slate-900 overflow-x-auto">
                {safeMermaid}
              </pre>
            </div>
          ) : svgPreviewUrl ? (
            <div
              className="flex items-center justify-center w-full h-full origin-center transition-transform duration-150"
              style={{ transform: `scale(${zoom / 100})` }}
            >
              <img
                src={svgPreviewUrl}
                alt={`Flowchart diagram for ${runbook.product}: ${runbook.topic}`}
                referrerPolicy="no-referrer"
                style={{ maxHeight: `${imageMaxHeightPx}px` }}
                className="block max-w-full h-auto object-contain select-none"
              />
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">Rendering flow diagram...</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="px-3.5 py-2.5 rounded-md border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/30 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-blue-900 dark:text-blue-200">
              {runbook.product} — {runbook.topic}
            </span>
            <span className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
              {branches.length} architectural domains
            </span>
          </div>
          {branches.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No architecture branches available for this runbook yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {branches.map((branch) => (
                <div
                  key={branch.label}
                  className={`border border-slate-200 dark:border-slate-800 border-l-3 ${
                    BRANCH_ACCENTS[branch.category]
                  } rounded-md bg-slate-50/60 dark:bg-slate-950/50 p-3.5 space-y-2`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {branch.label}
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {branch.children.length}
                    </span>
                  </div>
                  <ul className="space-y-1">
                    {branch.children.map((child, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-slate-700 dark:text-slate-300 leading-snug truncate"
                        title={child}
                      >
                        • {child}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {viewMode === 'flow' && (
        <details className="text-xs text-slate-600 dark:text-slate-400">
          <summary className="cursor-pointer hover:text-slate-900 dark:hover:text-slate-200 font-medium">
            View Mermaid source definition
          </summary>
          <pre className="mt-2 p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto text-slate-800 dark:text-slate-200">
            {safeMermaid}
          </pre>
        </details>
      )}
    </section>
  );
};
