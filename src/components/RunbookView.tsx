import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckSquare,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  MessageSquare,
  PlayCircle,
  Printer,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import type { EnvironmentScope, Runbook } from '../types';
import { serializeRunbookToMarkdown } from '../utils/runbookUtils';
import { TopicVisuals } from './TopicVisuals';
import { TtsButton } from './TtsButton';

interface RunbookViewProps {
  runbook: Runbook;
  theme: 'light' | 'dark';
  osFilter: EnvironmentScope;
  onOsFilterChange: (os: EnvironmentScope) => void;
  onToggleStep: (stepId: string) => void;
  onResetChecklist: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAskAboutStep: (prompt: string) => void;
  onRefineWithDetails: (extraContext: string) => void;
  onOpenQuickTemplate: () => void;
}

const OS_OPTIONS: Array<{ value: EnvironmentScope; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'mac', label: 'Mac' },
  { value: 'linux', label: 'Linux' },
  { value: 'windows', label: 'Windows' },
];

export const RunbookView: React.FC<RunbookViewProps> = ({
  runbook,
  theme,
  osFilter,
  onOsFilterChange,
  onToggleStep,
  onResetChecklist,
  onEdit,
  onDelete,
  onAskAboutStep,
  onRefineWithDetails,
  onOpenQuickTemplate,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [clarifyInput, setClarifyInput] = useState('');

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadMarkdown = () => {
    const md = serializeRunbookToMarkdown(runbook);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${runbook.product}-${runbook.topic}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 64) + '.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredCommands = useMemo(() => {
    if (osFilter === 'all') return runbook.commands;
    return runbook.commands.filter((c) => c.os === 'all' || c.os === osFilter);
  }, [runbook.commands, osFilter]);

  const filteredLogs = useMemo(() => {
    if (osFilter === 'all') return runbook.logDirectories;
    return runbook.logDirectories.filter((l) => l.os === 'all' || l.os === osFilter);
  }, [runbook.logDirectories, osFilter]);

  const completedSet = useMemo(() => new Set(runbook.completedStepIds || []), [runbook.completedStepIds]);
  const totalSteps = useMemo(
    () => runbook.troubleshooting.reduce((acc, t) => acc + t.steps.length, 0),
    [runbook.troubleshooting]
  );
  const completedCount = useMemo(() => {
    let count = 0;
    runbook.troubleshooting.forEach((t) => {
      t.steps.forEach((_, idx) => {
        if (completedSet.has(`${t.id}-step-${idx}`)) count += 1;
      });
    });
    return count;
  }, [runbook.troubleshooting, completedSet]);

  const score = runbook.confidenceScore;
  const scoreTone =
    runbook.needsMoreDetails || score.overall <= 5
      ? 'text-amber-700 dark:text-amber-400'
      : score.overall >= 8
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-blue-700 dark:text-blue-400';

  const scoreLabel = runbook.needsMoreDetails
    ? 'Needs More Details'
    : score.overall >= 8
    ? 'High Confidence'
    : 'Moderate Confidence';

  const jumpToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-8">
      {/* Runbook Title Header & Action Row */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-blue-700 dark:text-blue-400">{runbook.product}</span>
              <span aria-hidden="true">·</span>
              <span>Environment: {runbook.environmentScope}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {runbook.topic}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={onOpenQuickTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Customer Reply
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            {confirmDelete ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    onDelete();
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-red-600 hover:bg-red-700 text-white whitespace-nowrap shrink-0"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-red-600 hover:border-red-300 dark:hover:border-red-800 whitespace-nowrap shrink-0"
                aria-label="Delete runbook"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>

        {/* Confidence Score Strip (F-02) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2">
          <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-md p-4 bg-slate-50/70 dark:bg-slate-900/70 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Response Confidence &amp; Sufficiency
              </p>
              <p className={`text-sm font-semibold mt-0.5 ${scoreTone}`}>{scoreLabel}</p>
            </div>
            <div className="text-right">
              <span className={`text-2xl font-bold font-mono tabular-nums ${scoreTone}`}>
                {score.overall}
              </span>
              <span className="text-sm font-mono text-slate-400"> / 10</span>
            </div>
          </div>

          <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-md p-4 bg-white dark:bg-slate-900/40 flex flex-col justify-center gap-1.5">
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
              <span>Clarity: {score.clarity}/10</span>
              <span aria-hidden="true">·</span>
              <span>Grounding: {score.grounding}/10</span>
              <span aria-hidden="true">·</span>
              <span>Completeness: {score.completeness}/10</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {score.rationale}
            </p>
          </div>
        </div>

        {/* Mandatory Insufficient Context Warning (F-02) */}
        {runbook.needsMoreDetails && (
          <div className="border border-amber-300 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 rounded-md p-5 space-y-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  Accuracy Not Assured — Additional Context Required
                </h2>
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  The initial request does not contain enough version, environment, or error context
                  to guarantee exact commands or steps. Provide the details below to refine this guide:
                </p>
              </div>
            </div>
            {runbook.clarifyingQuestions.length > 0 && (
              <ul className="list-disc pl-10 space-y-1 text-sm text-amber-900 dark:text-amber-200">
                {runbook.clarifyingQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!clarifyInput.trim()) return;
                onRefineWithDetails(clarifyInput.trim());
                setClarifyInput('');
              }}
              className="flex flex-col sm:flex-row gap-2 pl-0 sm:pl-8 pt-1 no-print"
            >
              <input
                type="text"
                value={clarifyInput}
                onChange={(e) => setClarifyInput(e.target.value)}
                placeholder="Add edition, OS version, exact error code, or deployment details..."
                className="flex-1 px-3 py-2 text-sm rounded-md border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-md bg-amber-700 hover:bg-amber-800 text-white whitespace-nowrap shrink-0"
              >
                Refine Runbook
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Section 1: Summary & Trusted Official Resources (F-01, F-03) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Summary
            </h2>
            <TtsButton textToSpeak={`${runbook.product} ${runbook.topic}. ${runbook.summary}`} />
          </div>
          <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 max-w-prose">
            {runbook.summary}
          </p>
        </div>

        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-lg p-5 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Help Articles &amp; Knowledge Base
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {runbook.helpLinks.length} verified
            </span>
          </div>
          {runbook.helpLinks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No verified official URLs attached yet. Click Edit to add trusted vendor links.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {runbook.helpLinks.map((link) => (
                <li key={link.url} className="py-2.5 first:pt-0 last:pb-0">
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start justify-between gap-3 text-sm text-slate-800 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                  >
                    <span className="space-y-0.5">
                      <span className="font-medium flex items-center gap-1.5">
                        {link.sourceType === 'official-video' ? (
                          <PlayCircle className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                        ) : (
                          <BookOpen className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                        )}
                        {link.title}
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {link.sourceType === 'official-video'
                          ? 'Official Video'
                          : link.sourceType === 'help-article'
                          ? 'Help Article'
                          : 'Official Documentation'}{' '}
                        · {link.domain}
                      </span>
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-1 text-slate-400 group-hover:text-blue-600" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Section 2: Interactive Mind Map & Mermaid Flowchart (F-06) */}
      <TopicVisuals runbook={runbook} theme={theme} />

      {/* Section 3: Dependencies & Core Features */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          id="sec-dependencies"
          className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Dependencies &amp; Prerequisites
          </h2>
          {runbook.dependencies.length === 0 ? (
            <p className="text-sm text-slate-500">No dependencies documented.</p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {runbook.dependencies.map((dep, idx) => (
                <li key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {dep.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {dep.required ? 'Required' : 'Optional'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{dep.role}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div
          id="sec-features"
          className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Core Features
          </h2>
          {runbook.features.length === 0 ? (
            <p className="text-sm text-slate-500">No core features documented.</p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {runbook.features.map((feat, idx) => (
                <li key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {feat.name}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{feat.description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Section 4: Key Takeaways & Limitations */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Key Takeaways
          </h2>
          <ol className="space-y-3">
            {runbook.keyTakeaways.map((point, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                <span className="font-mono tabular-nums text-xs text-blue-700 dark:text-blue-400 font-semibold mt-0.5">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="leading-relaxed">{point}</span>
              </li>
            ))}
          </ol>
        </div>

        <div
          id="sec-limitations"
          className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Limitations &amp; Operational Gotchas
          </h2>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {runbook.limitations.map((lim, idx) => (
              <li key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {lim.title}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      lim.severity === 'high'
                        ? 'text-red-700 dark:text-red-400'
                        : lim.severity === 'medium'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Impact: {lim.severity.charAt(0).toUpperCase() + lim.severity.slice(1)}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400">{lim.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Section 5: Expected Behavior & Design Status */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4 bg-slate-50/50 dark:bg-slate-900/50">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Expected Behavior &amp; Design Status
          </h2>
          <span
            className={`px-2.5 py-1 text-xs font-semibold rounded-full uppercase tracking-wide ${
              runbook.expectedBehavior?.status === 'by-design'
                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                : runbook.expectedBehavior?.status === 'known-issue'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                : runbook.expectedBehavior?.status === 'expected'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {runbook.expectedBehavior?.status === 'by-design'
              ? 'By Design'
              : runbook.expectedBehavior?.status === 'known-issue'
              ? 'Known Issue'
              : runbook.expectedBehavior?.status === 'expected'
              ? 'Expected Behavior: Yes'
              : 'N/A'}
          </span>
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {runbook.expectedBehavior?.summary || 'Standard expected platform behavior.'}
        </p>
      </section>

      {/* Section 5: OS Filter + Syntax & Commands Playbook (F-01, F-10) */}
      <section id="sec-commands" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Syntax, Commands &amp; Usage Examples
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Filter commands and log directories by target environment.
            </p>
          </div>
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md no-print">
            {OS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onOsFilterChange(opt.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  osFilter === opt.value
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filteredCommands.length === 0 ? (
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 text-center space-y-2">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No commands match the selected environment ({osFilter}).
            </p>
            <button
              type="button"
              onClick={() => onOsFilterChange('all')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
            >
              Show all environments
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredCommands.map((cmd) => (
              <article
                key={cmd.id}
                className="border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3 bg-white dark:bg-slate-900/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {cmd.title}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Target: {cmd.os}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400">{cmd.explanation}</p>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50 dark:bg-slate-950 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Syntax
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(`${cmd.id}-syn`, cmd.syntax)}
                        className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 no-print"
                      >
                        {copiedId === `${cmd.id}-syn` ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto whitespace-pre-wrap break-all">
                      {cmd.syntax}
                    </pre>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50 dark:bg-slate-950 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Example Usage
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(`${cmd.id}-ex`, cmd.example)}
                        className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 no-print"
                      >
                        {copiedId === `${cmd.id}-ex` ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="text-xs font-mono text-slate-900 dark:text-slate-100 overflow-x-auto whitespace-pre-wrap break-all">
                      {cmd.example}
                    </pre>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Section 6: Interactive Troubleshooting Checklist (F-10) */}
      <section
        id="sec-troubleshooting"
        className="border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Troubleshooting Guide &amp; Interactive Checklist
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Check off diagnostic steps as you triage; progress saves automatically.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {completedCount} / {totalSteps} checks completed
            </span>
            {completedCount > 0 && (
              <button
                type="button"
                onClick={onResetChecklist}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 no-print"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {runbook.troubleshooting.map((item) => (
            <div
              key={item.id}
              className="pb-6 last:pb-0 border-b last:border-b-0 border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.symptom}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Probable cause: {item.probableCause}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAskAboutStep(
                      `Help troubleshoot this issue on ${runbook.product} (${runbook.topic}): "${item.symptom}". Probable cause: ${item.probableCause}.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 whitespace-nowrap shrink-0 no-print"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Ask AI about this
                </button>
              </div>

              <ul className="space-y-2">
                {item.steps.map((step, idx) => {
                  const stepId = `${item.id}-step-${idx}`;
                  const checked = completedSet.has(stepId);
                  return (
                    <li key={stepId}>
                      <button
                        type="button"
                        onClick={() => onToggleStep(stepId)}
                        className="w-full text-left flex items-start gap-2.5 py-1.5 px-2 rounded hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <span
                          className={`text-sm leading-relaxed ${
                            checked
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {item.verificationCommand && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <code className="text-xs font-mono text-slate-800 dark:text-slate-200 truncate">
                    Verify: {item.verificationCommand}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(`${item.id}-ver`, item.verificationCommand!)}
                    className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-blue-700 whitespace-nowrap shrink-0 no-print"
                  >
                    {copiedId === `${item.id}-ver` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === `${item.id}-ver` ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Section 7: Log Directories Table (F-01, F-10) */}
      <section id="sec-logs" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Log Directories &amp; Diagnostic Files
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {filteredLogs.length} locations
          </span>
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Directory / Portal Path</th>
                <th className="py-3 px-4">Env</th>
                <th className="py-3 px-4">What to Check</th>
                <th className="py-3 px-4">Key Log Files</th>
                <th className="py-3 px-4 text-right no-print">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-slate-500">
                    No log directories match the current environment filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-900 dark:text-slate-100 break-all">
                      {log.path}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {log.os}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{log.purpose}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {log.keyFiles.join(', ') || '—'}
                    </td>
                    <td className="py-3 px-4 text-right no-print">
                      <button
                        type="button"
                        onClick={() => copyText(log.id, log.path)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 whitespace-nowrap"
                      >
                        {copiedId === log.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copy path
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
