import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { EnvironmentScope, HelpLinkType, Runbook } from '../types';
import { buildMindMapFromRunbook, isTrustedUrl, sanitizeHelpLinks, sanitizeMermaidCode } from '../utils/runbookUtils';

interface RunbookEditorModalProps {
  runbook: Runbook;
  isNew?: boolean;
  onSave: (updated: Runbook) => void;
  onClose: () => void;
}

export const RunbookEditorModal: React.FC<RunbookEditorModalProps> = ({
  runbook,
  isNew,
  onSave,
  onClose,
}) => {
  const [product, setProduct] = useState(runbook.product);
  const [topic, setTopic] = useState(runbook.topic);
  const [environmentScope, setEnvironmentScope] = useState<EnvironmentScope>(runbook.environmentScope);
  const [summary, setSummary] = useState(runbook.summary);
  const [takeawaysText, setTakeawaysText] = useState(runbook.keyTakeaways.join('\n'));
  const [mermaidCode, setMermaidCode] = useState(runbook.mermaidDiagram);

  const [dependencies, setDependencies] = useState(runbook.dependencies);
  const [limitations, setLimitations] = useState(runbook.limitations);
  const [commands, setCommands] = useState(runbook.commands);
  const [logDirectories, setLogDirectories] = useState(runbook.logDirectories);
  const [helpLinks, setHelpLinks] = useState(runbook.helpLinks);
  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkType, setNewLinkType] = useState<HelpLinkType>('official-doc');
  const [linkError, setLinkError] = useState('');

  const [expectedStatus, setExpectedStatus] = useState<'by-design' | 'known-issue' | 'expected' | 'na'>(
    runbook.expectedBehavior?.status || 'by-design'
  );
  const [expectedSummary, setExpectedSummary] = useState(
    runbook.expectedBehavior?.summary || ''
  );

  const handleAddLink = () => {
    const check = isTrustedUrl(newLinkUrl);
    if (!check.valid) {
      setLinkError(
        'Only HTTPS links from trusted official vendor domains (e.g., help.tableau.com, help.salesforce.com, youtube.com, man7.org) are allowed.'
      );
      return;
    }
    setLinkError('');
    setHelpLinks((prev) =>
      sanitizeHelpLinks([
        ...prev,
        { title: newLinkTitle.trim() || check.domain, url: check.normalizedUrl, sourceType: newLinkType },
      ])
    );
    setNewLinkTitle('');
    setNewLinkUrl('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTakeaways = takeawaysText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 10);

    const updated: Runbook = {
      ...runbook,
      product: product.trim() || runbook.product,
      topic: topic.trim() || runbook.topic,
      environmentScope,
      summary: summary.trim() || runbook.summary,
      dependencies: dependencies.filter((d) => d.name.trim()),
      features: (runbook.features || []).slice(0, 4),
      keyTakeaways: cleanedTakeaways,
      limitations: limitations.filter((l) => l.title.trim()),
      expectedBehavior: {
        status: expectedStatus,
        summary: expectedSummary.trim() || 'Standard expected platform behavior.',
      },
      commands: commands.filter((c) => c.title.trim() && (c.syntax.trim() || c.example.trim())),
      logDirectories: logDirectories.filter((l) => l.path.trim()),
      helpLinks: sanitizeHelpLinks(helpLinks),
      mermaidDiagram: sanitizeMermaidCode(mermaidCode, product, topic),
      updatedAt: new Date().toISOString(),
    };
    updated.mindMapBranches = buildMindMapFromRunbook(updated);
    onSave(updated);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-3xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isNew ? 'Create Manual Runbook' : 'Edit Runbook'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Changes sync automatically across devices when signed in.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Product
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                placeholder="e.g., Tableau Next, Data 360, Linux"
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Topic
              </label>
              <input
                type="text"
                required
                maxLength={180}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Workspace Permissions"
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Environment
              </label>
              <select
                value={environmentScope}
                onChange={(e) => setEnvironmentScope(e.target.value as EnvironmentScope)}
                className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="all">All</option>
                <option value="mac">Mac</option>
                <option value="linux">Linux</option>
                <option value="windows">Windows</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Summary
            </label>
            <textarea
              rows={3}
              required
              maxLength={2000}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Enter a short operational summary..."
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Dependencies */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Dependencies
              </label>
              <button
                type="button"
                onClick={() =>
                  setDependencies((prev) => [...prev, { name: '', role: '', required: true }])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Add Dependency
              </button>
            </div>
            {dependencies.map((dep, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Dependency name"
                  value={dep.name}
                  onChange={(e) =>
                    setDependencies((prev) =>
                      prev.map((d, i) => (i === idx ? { ...d, name: e.target.value } : d))
                    )
                  }
                  className="col-span-4 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  placeholder="Why it is required"
                  value={dep.role}
                  onChange={(e) =>
                    setDependencies((prev) =>
                      prev.map((d, i) => (i === idx ? { ...d, role: e.target.value } : d))
                    )
                  }
                  className="col-span-7 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setDependencies((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 p-1.5 text-slate-400 hover:text-red-600"
                  aria-label="Remove dependency"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Takeaways */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Key Takeaways (one per line)
            </label>
            <textarea
              rows={3}
              value={takeawaysText}
              onChange={(e) => setTakeawaysText(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Limitations */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Limitations
              </label>
              <button
                type="button"
                onClick={() =>
                  setLimitations((prev) => [...prev, { title: '', detail: '', severity: 'medium' }])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Add Limitation
              </button>
            </div>
            {limitations.map((lim, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Title"
                  value={lim.title}
                  onChange={(e) =>
                    setLimitations((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, title: e.target.value } : l))
                    )
                  }
                  className="col-span-4 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  placeholder="Detail"
                  value={lim.detail}
                  onChange={(e) =>
                    setLimitations((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, detail: e.target.value } : l))
                    )
                  }
                  className="col-span-5 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <select
                  value={lim.severity}
                  onChange={(e) =>
                    setLimitations((prev) =>
                      prev.map((l, i) =>
                        i === idx ? { ...l, severity: e.target.value as 'low' | 'medium' | 'high' } : l
                      )
                    )
                  }
                  className="col-span-2 px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
                <button
                  type="button"
                  onClick={() => setLimitations((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 p-1.5 text-slate-400 hover:text-red-600"
                  aria-label="Remove limitation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Commands */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Commands &amp; Examples
              </label>
              <button
                type="button"
                onClick={() =>
                  setCommands((prev) => [
                    ...prev,
                    {
                      id: `cmd_${Date.now()}`,
                      title: '',
                      syntax: '',
                      example: '',
                      explanation: '',
                      os: environmentScope,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Add Command
              </button>
            </div>
            {commands.map((cmd, idx) => (
              <div
                key={cmd.id || idx}
                className="p-3 rounded-md border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Command title"
                    value={cmd.title}
                    onChange={(e) =>
                      setCommands((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, title: e.target.value } : c))
                      )
                    }
                    className="flex-1 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  <select
                    value={cmd.os}
                    onChange={(e) =>
                      setCommands((prev) =>
                        prev.map((c, i) =>
                          i === idx ? { ...c, os: e.target.value as EnvironmentScope } : c
                        )
                      )
                    }
                    className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="all">All</option>
                    <option value="mac">Mac</option>
                    <option value="linux">Linux</option>
                    <option value="windows">Windows</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setCommands((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                    aria-label="Remove command"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Syntax (e.g., tsm maintenance backup -f <file>)"
                  value={cmd.syntax}
                  onChange={(e) =>
                    setCommands((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, syntax: e.target.value } : c))
                    )
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  placeholder="Concrete example"
                  value={cmd.example}
                  onChange={(e) =>
                    setCommands((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, example: e.target.value } : c))
                    )
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            ))}
          </div>

          {/* Log Directories */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Log Directories
              </label>
              <button
                type="button"
                onClick={() =>
                  setLogDirectories((prev) => [
                    ...prev,
                    { id: `log_${Date.now()}`, path: '', os: environmentScope, purpose: '', keyFiles: [] },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Add Log Path
              </button>
            </div>
            {logDirectories.map((log, idx) => (
              <div key={log.id || idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Directory path"
                  value={log.path}
                  onChange={(e) =>
                    setLogDirectories((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, path: e.target.value } : l))
                    )
                  }
                  className="col-span-5 px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  placeholder="Purpose"
                  value={log.purpose}
                  onChange={(e) =>
                    setLogDirectories((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, purpose: e.target.value } : l))
                    )
                  }
                  className="col-span-6 px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setLogDirectories((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 p-1.5 text-slate-400 hover:text-red-600"
                  aria-label="Remove log directory"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Trusted Official Links */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Trusted Official Documentation &amp; Video Links
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Resource title"
                value={newLinkTitle}
                onChange={(e) => setNewLinkTitle(e.target.value)}
                className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <input
                type="url"
                placeholder="https://help.tableau.com/..."
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <select
                value={newLinkType}
                onChange={(e) => setNewLinkType(e.target.value as HelpLinkType)}
                className="px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="official-doc">Official Doc</option>
                <option value="help-article">Help Article</option>
                <option value="official-video">Official Video</option>
              </select>
              <button
                type="button"
                onClick={handleAddLink}
                className="px-3 py-1.5 text-xs font-medium rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
              >
                Add Link
              </button>
            </div>
            {linkError && <p className="text-xs text-red-600 dark:text-red-400">{linkError}</p>}
            {helpLinks.length > 0 && (
              <ul className="space-y-1">
                {helpLinks.map((hl) => (
                  <li
                    key={hl.url}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <span className="truncate text-slate-700 dark:text-slate-300">
                      {hl.title} · {hl.domain}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHelpLinks((prev) => prev.filter((item) => item.url !== hl.url))}
                      className="text-slate-400 hover:text-red-600 ml-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Mermaid Source */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Mermaid Flowchart Definition
            </label>
            <textarea
              rows={5}
              value={mermaidCode}
              onChange={(e) => setMermaidCode(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
