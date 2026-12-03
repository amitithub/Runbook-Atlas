import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { KnowledgeEntry, ProviderId } from '../types';
import { draftKnowledgeWithAiApi, StaticBackendUnavailableError } from '../services/apiClient';

interface KnowledgeStudioProps {
  knowledgeEntries: KnowledgeEntry[];
  ownerId: string;
  selectedProvider: ProviderId;
  selectedModel: string;
  onCreateEntry: (entry: KnowledgeEntry) => void;
  onUpdateEntry: (entry: KnowledgeEntry) => void;
  onDeleteEntry: (id: string) => void;
}

export const KnowledgeStudio: React.FC<KnowledgeStudioProps> = ({
  knowledgeEntries,
  ownerId,
  selectedProvider,
  selectedModel,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
}) => {
  const [selectedId, setSelectedId] = useState<string>(() => knowledgeEntries[0]?.id || '');
  const [filterQuery, setFilterQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [formTopic, setFormTopic] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formHelpArticle, setFormHelpArticle] = useState('');
  const [formCommands, setFormCommands] = useState('');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const filteredEntries = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return knowledgeEntries;
    return knowledgeEntries.filter(
      (e) =>
        e.topicName.toLowerCase().includes(q) ||
        (e.summary || '').toLowerCase().includes(q) ||
        e.helpArticleUrl.toLowerCase().includes(q) ||
        e.commandsText.toLowerCase().includes(q)
    );
  }, [knowledgeEntries, filterQuery]);

  const activeEntry = useMemo(
    () =>
      knowledgeEntries.find((e) => e.id === selectedId) ||
      filteredEntries[0] ||
      knowledgeEntries[0] ||
      null,
    [knowledgeEntries, filteredEntries, selectedId]
  );

  // Placeholder-only create form (no pre-filled values)
  const startCreate = () => {
    setIsCreating(true);
    setIsEditing(true);
    setFormTopic('');
    setFormSummary('');
    setFormHelpArticle('');
    setFormCommands('');
    setAiError('');
  };

  const startEdit = (entry: KnowledgeEntry) => {
    setIsCreating(false);
    setIsEditing(true);
    setFormTopic(entry.topicName);
    setFormSummary(entry.summary || '');
    setFormHelpArticle(entry.helpArticleUrl);
    setFormCommands(entry.commandsText);
    setAiError('');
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
        summary: formSummary.trim(),
        helpArticleUrl: formHelpArticle.trim(),
        commandsText: formCommands.trim(),
        createdAt: now,
        updatedAt: now,
      };
      onCreateEntry(created);
      setSelectedId(created.id);
    } else if (activeEntry) {
      const updated: KnowledgeEntry = {
        ...activeEntry,
        topicName: formTopic.trim(),
        summary: formSummary.trim(),
        helpArticleUrl: formHelpArticle.trim(),
        commandsText: formCommands.trim(),
        updatedAt: now,
      };
      onUpdateEntry(updated);
    }
    setIsEditing(false);
    setIsCreating(false);
  };

  const handleAiAssist = async () => {
    const topic = formTopic.trim();
    if (!topic) {
      setAiError('Enter a Topic Name first so AI Assist can draft the summary and commands.');
      return;
    }
    setAiError('');
    setAiLoading(true);
    try {
      const drafted = await draftKnowledgeWithAiApi({
        topicName: topic,
        helpArticleUrl: formHelpArticle.trim() || undefined,
        existingSummary: formSummary.trim() || undefined,
        existingCommands: formCommands.trim() || undefined,
        provider: selectedProvider,
        model: selectedModel,
      });
      if (drafted.summary) setFormSummary(drafted.summary);
      if (drafted.commandsText) setFormCommands(drafted.commandsText);
    } catch (err) {
      if (err instanceof StaticBackendUnavailableError) {
        setAiError(
          'AI Assist requires an API key in Settings (BYOK) or a running backend server.'
        );
      } else {
        setAiError(err instanceof Error ? err.message : 'AI Assist failed.');
      }
    } finally {
      setAiLoading(false);
    }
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-blue-600" />
            Knowledge Base Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Manage topics, summaries, official help article URLs, and reference commands with built-in AI assistance.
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
              <p className="text-sm text-slate-500 p-4 text-center">
                No knowledge entries yet. Click &ldquo;New Knowledge Entry&rdquo; to add one.
              </p>
            ) : (
              filteredEntries.map((entry) => {
                const isSelected = activeEntry?.id === entry.id && !isCreating;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(entry.id);
                      setIsEditing(false);
                      setIsCreating(false);
                      setConfirmDeleteId(null);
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
                    {entry.summary && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {entry.summary}
                      </p>
                    )}
                    {entry.helpArticleUrl && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                        <Globe className="w-3 h-3 shrink-0" />
                        {entry.helpArticleUrl}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail / Editor View */}
        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900/80 p-6 space-y-5 shadow-sm">
          {isEditing ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {isCreating ? 'Create Knowledge Entry' : 'Edit Knowledge Entry'}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleAiAssist()}
                    disabled={aiLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiLoading ? 'Drafting...' : 'AI Assist'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      setIsCreating(false);
                    }}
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

              {aiError && (
                <div className="p-2.5 rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300">
                  {aiError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Topic Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={formTopic}
                  onChange={(e) => setFormTopic(e.target.value)}
                  placeholder="Enter topic name (e.g., Salesforce Flow Limit Troubleshooting)"
                  className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Summary
                </label>
                <textarea
                  rows={4}
                  required
                  maxLength={2000}
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  placeholder="Enter a clear operational summary or click AI Assist to draft one..."
                  className="w-full p-3 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Help Article (URL)
                </label>
                <input
                  type="url"
                  maxLength={400}
                  value={formHelpArticle}
                  onChange={(e) => setFormHelpArticle(e.target.value)}
                  placeholder="https://help.salesforce.com/s/articleView?id=..."
                  className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Commands &amp; Reference Snippets (Optional)
                </label>
                <textarea
                  rows={5}
                  maxLength={5000}
                  value={formCommands}
                  onChange={(e) => setFormCommands(e.target.value)}
                  placeholder="Enter reference commands or click AI Assist to generate snippets..."
                  className="w-full p-3 font-mono text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 leading-relaxed"
                />
              </div>
            </form>
          ) : activeEntry ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-1">
                  <p className="text-xs font-mono text-blue-700 dark:text-blue-400">
                    Knowledge Base Entry
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {activeEntry.topicName}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(activeEntry)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  {confirmDeleteId === activeEntry.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteEntry(activeEntry.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium rounded bg-red-600 text-white"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 text-xs text-slate-500"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeEntry.id)}
                      className="p-1.5 rounded border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-500">Summary</span>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {activeEntry.summary || 'No summary added yet. Click Edit to add one or use AI Assist.'}
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-slate-500 block">
                  Help Article (URL)
                </span>
                {activeEntry.helpArticleUrl ? (
                  <a
                    href={activeEntry.helpArticleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline break-all"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" />
                    {activeEntry.helpArticleUrl}
                  </a>
                ) : (
                  <p className="text-xs text-slate-500">No help article URL attached.</p>
                )}
              </div>

              {activeEntry.commandsText && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">
                      Commands &amp; Reference Snippets
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCommands(activeEntry.commandsText, activeEntry.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {copiedId === activeEntry.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === activeEntry.id ? 'Copied' : 'Copy Commands'}
                    </button>
                  </div>
                  <pre className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-xs overflow-x-auto text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {activeEntry.commandsText}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="p-12 text-center space-y-3">
              <p className="text-sm text-slate-500">
                Select a knowledge entry or create a new one with AI Assist.
              </p>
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
