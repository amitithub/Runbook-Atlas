import React, { useState, useMemo } from 'react';
import { BookOpen, Check, Copy, ExternalLink, Plus, Search, Trash2, Globe } from 'lucide-react';
import type { KnowledgeEntry } from '../types';

interface KnowledgeStudioProps {
  knowledgeEntries: KnowledgeEntry[];
  ownerId: string;
  onCreateEntry: (entry: KnowledgeEntry) => void;
  onUpdateEntry: (entry: KnowledgeEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export const KnowledgeStudio: React.FC<KnowledgeStudioProps> = ({
  knowledgeEntries,
  ownerId,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
}) => {
  const [selectedId, setSelectedId] = useState<string>(() => knowledgeEntries[0]?.id || '');
  const [filterQuery, setFilterQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [formTopic, setFormTopic] = useState('');
  const [formHelpArticle, setFormHelpArticle] = useState('');
  const [formCommands, setFormCommands] = useState('');

  const filteredEntries = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return knowledgeEntries;
    return knowledgeEntries.filter(
      (e) =>
        e.topicName.toLowerCase().includes(q) ||
        e.helpArticleUrl.toLowerCase().includes(q) ||
        e.commandsText.toLowerCase().includes(q)
    );
  }, [knowledgeEntries, filterQuery]);

  const activeEntry = useMemo(
    () => knowledgeEntries.find((e) => e.id === selectedId) || filteredEntries[0] || knowledgeEntries[0] || null,
    [knowledgeEntries, filteredEntries, selectedId]
  );

  const startCreate = () => {
    setIsCreating(true);
    setIsEditing(true);
    setFormTopic('');
    setFormHelpArticle('https://help.salesforce.com/s/');
    setFormCommands('# Enter reference commands or paste web snippets here\nsf org login web --alias target-org\n');
  };

  const startEdit = (entry: KnowledgeEntry) => {
    setIsCreating(false);
    setIsEditing(true);
    setFormTopic(entry.topicName);
    setFormHelpArticle(entry.helpArticleUrl);
    setFormCommands(entry.commandsText);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTopic.trim()) return;
    const now = new Date().toISOString();

    if (isCreating) {
      const created: KnowledgeEntry = {
        id: `kn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ownerId,
        topicName: formTopic.trim(),
        helpArticleUrl: formHelpArticle.trim() || 'https://help.salesforce.com/s/',
        commandsText: formCommands,
        createdAt: now,
        updatedAt: now,
      };
      onCreateEntry(created);
      setSelectedId(created.id);
    } else if (activeEntry) {
      const updated: KnowledgeEntry = {
        ...activeEntry,
        topicName: formTopic.trim(),
        helpArticleUrl: formHelpArticle.trim(),
        commandsText: formCommands,
        updatedAt: now,
      };
      onUpdateEntry(updated);
    }
    setIsEditing(false);
    setIsCreating(false);
  };

  const handleCopyCommands = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handlePullSnippet = () => {
    const snippets = [
      '# Salesforce CLI Auth & Org Check\nsf org login web --alias prod\nsf data query --query "SELECT Id, Name FROM Organization" --target-org prod',
      '# Tableau Next & Data 360 Health Check\nsf api request rest \'/services/data/v63.0/ssot/data-streams\' --target-org prod',
      '# Linux systemd Service Diagnostics\nsf systemctl status <service_name>\nsf journalctl -u <service_name> -p err -n 50 --no-pager',
    ];
    const randomSnippet = snippets[Math.floor(Math.random() * snippets.length)];
    setFormCommands((prev) => (prev ? `${prev}\n\n${randomSnippet}` : randomSnippet));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-blue-600" />
            Knowledge Base Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Maintain custom knowledge base entries with topic names, official help articles, and quick-reference command snippets.
          </p>
        </div>

        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Knowledge Entry
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search knowledge base..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-2 max-h-[550px] overflow-y-auto pr-1">
            {filteredEntries.length === 0 ? (
              <p className="text-sm text-slate-500 p-4 text-center">No knowledge entries found.</p>
            ) : (
              filteredEntries.map((entry) => {
                const isSelected = activeEntry?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(entry.id);
                      setIsEditing(false);
                      setIsCreating(false);
                    }}
                    className={`w-full text-left p-3.5 rounded-lg border transition-all space-y-1 ${
                      isSelected
                        ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {entry.topicName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                      <Globe className="w-3 h-3 shrink-0" />
                      {entry.helpArticleUrl}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail / Editor View */}
        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900/80 p-6 space-y-5 shadow-sm">
          {isEditing && activeEntry ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {isCreating ? 'Create Knowledge Entry' : 'Edit Knowledge Entry'}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium rounded bg-blue-700 text-white hover:bg-blue-800"
                  >
                    Save Entry
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Topic Name
                </label>
                <input
                  type="text"
                  required
                  value={formTopic}
                  onChange={(e) => setFormTopic(e.target.value)}
                  placeholder="e.g., Salesforce Flow Limit Troubleshooting"
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Help Article (URL)
                </label>
                <input
                  type="url"
                  required
                  value={formHelpArticle}
                  onChange={(e) => setFormHelpArticle(e.target.value)}
                  placeholder="https://help.salesforce.com/s/articleView?id=..."
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Commands &amp; Reference Snippets
                  </label>
                  <button
                    type="button"
                    onClick={handlePullSnippet}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    + Pull Web / CLI Snippet
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={formCommands}
                  onChange={(e) => setFormCommands(e.target.value)}
                  placeholder="Type or paste commands manually..."
                  className="w-full p-3 font-mono text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 leading-relaxed"
                />
              </div>
            </form>
          ) : activeEntry ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-1">
                  <p className="text-xs font-mono text-blue-700 dark:text-blue-400">Knowledge Base Entry</p>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {activeEntry.topicName}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(activeEntry)}
                    className="px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(activeEntry.id)}
                    className="p-1.5 rounded border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                    aria-label="Delete entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Help Article Reference</span>
                <a
                  href={activeEntry.helpArticleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline break-all"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  {activeEntry.helpArticleUrl}
                </a>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Commands &amp; Reference Snippets
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCommands(activeEntry.commandsText, activeEntry.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {copiedId === activeEntry.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === activeEntry.id ? 'Copied' : 'Copy Commands'}
                  </button>
                </div>
                <pre className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {activeEntry.commandsText || 'No commands documented.'}
                </pre>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center space-y-3">
              <p className="text-sm text-slate-500">Select a knowledge entry or create a new one.</p>
              <button
                type="button"
                onClick={startCreate}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 text-white"
              >
                <Plus className="w-4 h-4" /> New Knowledge Entry
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
