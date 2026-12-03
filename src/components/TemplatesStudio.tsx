import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Mail,
  MessageCircle,
  MessageSquareText,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { CannedComment, CustomerTemplate, Runbook } from '../types';
import { interpolateTemplate } from '../utils/runbookUtils';

interface TemplatesStudioProps {
  templates: CustomerTemplate[];
  cannedComments: CannedComment[];
  activeRunbook: Runbook | null;
  ownerId: string;
  onCreateTemplate: (tpl: CustomerTemplate) => void;
  onUpdateTemplate: (tpl: CustomerTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onCreateCannedComment: (comment: CannedComment) => void;
  onUpdateCannedComment: (comment: CannedComment) => void;
  onDeleteCannedComment: (id: string) => void;
}

export const TemplatesStudio: React.FC<TemplatesStudioProps> = ({
  templates,
  cannedComments,
  activeRunbook,
  ownerId,
  onCreateTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
  onCreateCannedComment,
  onUpdateCannedComment,
  onDeleteCannedComment,
}) => {
  const [sectionTab, setSectionTab] = useState<'chat-email' | 'canned'>('chat-email');

  // --- Chat & Email Section State ---
  const [channelFilter, setChannelFilter] = useState<'all' | 'chat' | 'email'>('all');
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id || '');
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Placeholder-only dynamic variables (no hardcoded sample values)
  const [customerName, setCustomerName] = useState('');
  const [ticketId, setTicketId] = useState('');
  const [agentName, setAgentName] = useState('');
  const [nextStep, setNextStep] = useState('');

  // Chat & Email Form state (placeholder-only on create)
  const [formName, setFormName] = useState('');
  const [formUseCase, setFormUseCase] = useState('');
  const [formChannel, setFormChannel] = useState<'email' | 'chat'>('chat');
  const [formCategory, setFormCategory] = useState('');
  const [formContext, setFormContext] = useState('');
  const [formSubject, setFormSubject] = useState('');
  const [formBody, setFormBody] = useState('');

  // --- Canned Comments Section State ---
  const [cannedSearch, setCannedSearch] = useState('');
  const [selectedCannedId, setSelectedCannedId] = useState<string>(cannedComments[0]?.id || '');
  const [isEditingCanned, setIsEditingCanned] = useState(false);
  const [isCreatingCanned, setIsCreatingCanned] = useState(false);
  const [confirmDeleteCannedId, setConfirmDeleteCannedId] = useState<string | null>(null);
  const [cannedTitle, setCannedTitle] = useState('');
  const [cannedCategory, setCannedCategory] = useState('');
  const [cannedBody, setCannedBody] = useState('');

  const filteredTemplates = useMemo(() => {
    if (channelFilter === 'all') return templates;
    return templates.filter((t) => t.channel === channelFilter);
  }, [templates, channelFilter]);

  const activeTemplate = useMemo(
    () =>
      templates.find((t) => t.id === selectedId) ||
      filteredTemplates[0] ||
      templates[0] ||
      null,
    [templates, filteredTemplates, selectedId]
  );

  const filteredCanned = useMemo(() => {
    const q = cannedSearch.trim().toLowerCase();
    if (!q) return cannedComments;
    return cannedComments.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.body.toLowerCase().includes(q)
    );
  }, [cannedComments, cannedSearch]);

  const activeCanned = useMemo(
    () =>
      cannedComments.find((c) => c.id === selectedCannedId) ||
      filteredCanned[0] ||
      cannedComments[0] ||
      null,
    [cannedComments, filteredCanned, selectedCannedId]
  );

  const templateVars = useMemo<Record<string, string>>(
    () => ({
      customer_name: customerName,
      ticket_id: ticketId,
      agent_name: agentName,
      next_step: nextStep,
      product: activeRunbook?.product || '',
      topic: activeRunbook?.topic || '',
      summary: activeRunbook?.summary || '',
      official_link: activeRunbook?.helpLinks?.[0]?.url || '',
    }),
    [customerName, ticketId, agentName, nextStep, activeRunbook]
  );

  const renderedSubject = activeTemplate
    ? interpolateTemplate(activeTemplate.subject || '', templateVars)
    : '';
  const renderedBody = activeTemplate ? interpolateTemplate(activeTemplate.body, templateVars) : '';

  const startCreate = (presetChannel?: 'chat' | 'email') => {
    setIsCreating(true);
    setIsEditing(true);
    setFormName('');
    setFormUseCase('');
    setFormChannel(presetChannel || (channelFilter === 'email' ? 'email' : 'chat'));
    setFormCategory('');
    setFormContext('');
    setFormSubject('');
    setFormBody('');
  };

  const startEdit = (tpl: CustomerTemplate) => {
    setIsCreating(false);
    setIsEditing(true);
    setFormName(tpl.name);
    setFormUseCase(tpl.useCase || tpl.category || '');
    setFormChannel(tpl.channel);
    setFormCategory(tpl.category);
    setFormContext(tpl.context || '');
    setFormSubject(tpl.subject || '');
    setFormBody(tpl.body);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formBody.trim()) return;
    const now = new Date().toISOString();
    const resolvedCategory = formCategory.trim() || formUseCase.trim() || 'General';

    if (isCreating) {
      const created: CustomerTemplate = {
        id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ownerId,
        name: formName.trim(),
        useCase: formUseCase.trim(),
        channel: formChannel,
        category: resolvedCategory,
        context: formContext.trim(),
        subject: formChannel === 'email' ? formSubject.trim() : '',
        body: formBody.trim(),
        createdAt: now,
        updatedAt: now,
      };
      onCreateTemplate(created);
      setSelectedId(created.id);
    } else if (activeTemplate) {
      onUpdateTemplate({
        ...activeTemplate,
        name: formName.trim(),
        useCase: formUseCase.trim(),
        channel: formChannel,
        category: resolvedCategory,
        context: formContext.trim(),
        subject: formChannel === 'email' ? formSubject.trim() : '',
        body: formBody.trim(),
        updatedAt: now,
      });
    }
    setIsEditing(false);
    setIsCreating(false);
  };

  const startCreateCanned = () => {
    setIsCreatingCanned(true);
    setIsEditingCanned(true);
    setCannedTitle('');
    setCannedCategory('');
    setCannedBody('');
  };

  const startEditCanned = (comment: CannedComment) => {
    setIsCreatingCanned(false);
    setIsEditingCanned(true);
    setCannedTitle(comment.title);
    setCannedCategory(comment.category);
    setCannedBody(comment.body);
  };

  const handleSaveCanned = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cannedTitle.trim() || !cannedBody.trim()) return;
    const now = new Date().toISOString();
    if (isCreatingCanned) {
      const created: CannedComment = {
        id: `cc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ownerId,
        title: cannedTitle.trim(),
        category: cannedCategory.trim() || 'General',
        body: cannedBody.trim(),
        createdAt: now,
        updatedAt: now,
      };
      onCreateCannedComment(created);
      setSelectedCannedId(created.id);
    } else if (activeCanned) {
      onUpdateCannedComment({
        ...activeCanned,
        title: cannedTitle.trim(),
        category: cannedCategory.trim() || 'General',
        body: cannedBody.trim(),
        updatedAt: now,
      });
    }
    setIsEditingCanned(false);
    setIsCreatingCanned(false);
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Top Section Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Response Templates &amp; Canned Comments
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Manage dedicated Chat &amp; Email templates separately from quick Canned Comments.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
          <button
            type="button"
            onClick={() => setSectionTab('chat-email')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded transition-colors ${
              sectionTab === 'chat-email'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            Chat &amp; Email Templates
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('canned')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded transition-colors ${
              sectionTab === 'canned'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            Canned Comments
          </button>
        </div>
      </div>

      {/* SECTION 1: Chat & Email Templates */}
      {sectionTab === 'chat-email' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
              {(['all', 'chat', 'email'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap shrink-0 ${
                    channelFilter === ch
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => startCreate('chat')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                New Chat Template
              </button>
              <button
                type="button"
                onClick={() => startCreate('email')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                New Email Template
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Template List */}
            <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
              {filteredTemplates.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No templates yet. Create a Chat or Email template to get started.
                  </p>
                  <button
                    type="button"
                    onClick={() => startCreate()}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Create template
                  </button>
                </div>
              ) : (
                filteredTemplates.map((tpl) => {
                  const selected = activeTemplate?.id === tpl.id && !isCreating;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(tpl.id);
                        setIsEditing(false);
                        setIsCreating(false);
                        setConfirmDeleteId(null);
                      }}
                      className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                        selected
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'bg-white dark:bg-slate-900/50 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {tpl.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          {tpl.channel === 'email' ? (
                            <Mail className="w-3 h-3 shrink-0" />
                          ) : (
                            <MessageCircle className="w-3 h-3 shrink-0" />
                          )}
                          <span className="capitalize">{tpl.channel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{tpl.useCase || tpl.category}</span>
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Editor or Live Preview & Copy Panel */}
            <div className="lg:col-span-8 border border-slate-200 dark:border-slate-800 rounded-lg p-6 bg-white dark:bg-slate-900/50 space-y-5">
              {isEditing ? (
                <form onSubmit={handleSave} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {isCreating ? 'Create Chat / Email Template' : 'Edit Chat / Email Template'}
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {'{{customer_name}} {{product}} {{topic}} {{summary}} {{official_link}}'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder="Enter template name"
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Use Case
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={formUseCase}
                        onChange={(e) => setFormUseCase(e.target.value)}
                        placeholder="e.g., Permission issue triage"
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Channel
                      </label>
                      <select
                        value={formChannel}
                        onChange={(e) => setFormChannel(e.target.value as 'email' | 'chat')}
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      >
                        <option value="chat">Chat</option>
                        <option value="email">Email</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Context
                      </label>
                      <input
                        type="text"
                        maxLength={1000}
                        value={formContext}
                        onChange={(e) => setFormContext(e.target.value)}
                        placeholder="When to use this template or key prerequisite context..."
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    {formChannel === 'email' ? (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Email Subject
                        </label>
                        <input
                          type="text"
                          maxLength={200}
                          value={formSubject}
                          onChange={(e) => setFormSubject(e.target.value)}
                          placeholder="[{{ticket_id}}] {{product}} — {{topic}}"
                          className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Category
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={formCategory}
                          onChange={(e) => setFormCategory(e.target.value)}
                          placeholder="e.g., General Support"
                          className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Sample Template
                    </label>
                    <textarea
                      rows={8}
                      required
                      maxLength={4000}
                      value={formBody}
                      onChange={(e) => setFormBody(e.target.value)}
                      placeholder="Enter sample message template using {{customer_name}}, {{product}}, {{topic}}, {{next_step}}, {{official_link}}..."
                      className="w-full px-3 py-2 text-sm font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(false);
                        setIsCreating(false);
                      }}
                      className="px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white"
                    >
                      Save Template
                    </button>
                  </div>
                </form>
              ) : activeTemplate ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div className="space-y-0.5">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {activeTemplate.channel === 'email' ? 'Email Template' : 'Chat Template'}
                        {(activeTemplate.useCase || activeTemplate.category) &&
                          ` · Use case: ${activeTemplate.useCase || activeTemplate.category}`}
                      </p>
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {activeTemplate.name}
                      </h2>
                      {activeTemplate.context && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                          <span className="font-medium">Context:</span> {activeTemplate.context}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(activeTemplate)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {confirmDeleteId === activeTemplate.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTemplate(activeTemplate.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-3 py-1.5 text-xs font-medium rounded-md bg-red-600 text-white"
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
                          onClick={() => setConfirmDeleteId(activeTemplate.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-red-600 whitespace-nowrap shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Placeholder-only Dynamic Fill Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                        Customer Name
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Enter customer name"
                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                        Ticket / Case ID
                      </label>
                      <input
                        type="text"
                        value={ticketId}
                        onChange={(e) => setTicketId(e.target.value)}
                        placeholder="e.g., CASE-12345"
                        className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                        Agent Signature
                      </label>
                      <input
                        type="text"
                        value={agentName}
                        onChange={(e) => setAgentName(e.target.value)}
                        placeholder="Enter your name"
                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                        Recommended Next Step
                      </label>
                      <input
                        type="text"
                        value={nextStep}
                        onChange={(e) => setNextStep(e.target.value)}
                        placeholder="Enter next step..."
                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  {/* Rendered Ready-to-Send Preview */}
                  <div className="space-y-3">
                    {activeTemplate.channel === 'email' && renderedSubject && (
                      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                        <div className="min-w-0">
                          <span className="text-xs text-slate-500 dark:text-slate-400 mr-2">Subject:</span>
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {renderedSubject}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy('subj', renderedSubject)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap shrink-0"
                        >
                          {copiedKey === 'subj' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedKey === 'subj' ? 'Copied' : 'Copy Subject'}
                        </button>
                      </div>
                    )}

                    <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                      <pre className="text-sm whitespace-pre-wrap font-sans text-slate-800 dark:text-slate-200 leading-relaxed">
                        {renderedBody}
                      </pre>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Active runbook context:{' '}
                          {activeRunbook ? `${activeRunbook.product} — ${activeRunbook.topic}` : 'None'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              'body',
                              activeTemplate.channel === 'email' && renderedSubject
                                ? `Subject: ${renderedSubject}\n\n${renderedBody}`
                                : renderedBody
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap shrink-0"
                        >
                          {copiedKey === 'body' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedKey === 'body'
                            ? 'Copied to Clipboard'
                            : activeTemplate.channel === 'email'
                            ? 'Copy Full Email'
                            : 'Copy Chat Reply'}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-slate-500">
                    Select or create a Chat or Email template to preview.
                  </p>
                  <button
                    type="button"
                    onClick={() => startCreate()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" /> Create Template
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: Canned Comments */}
      {sectionTab === 'canned' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={cannedSearch}
                onChange={(e) => setCannedSearch(e.target.value)}
                placeholder="Search canned comments..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="button"
              onClick={startCreateCanned}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Canned Comment
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Canned Comments List */}
            <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
              {filteredCanned.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No canned comments yet.
                  </p>
                  <button
                    type="button"
                    onClick={startCreateCanned}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Add your first canned comment
                  </button>
                </div>
              ) : (
                filteredCanned.map((comment) => {
                  const selected = activeCanned?.id === comment.id && !isCreatingCanned;
                  return (
                    <button
                      key={comment.id}
                      type="button"
                      onClick={() => {
                        setSelectedCannedId(comment.id);
                        setIsEditingCanned(false);
                        setIsCreatingCanned(false);
                        setConfirmDeleteCannedId(null);
                      }}
                      className={`w-full text-left px-4 py-3.5 transition-colors space-y-1 ${
                        selected
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'bg-white dark:bg-slate-900/50 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {comment.title}
                        </p>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                          {comment.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {comment.body}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {/* Canned Comment Detail / Form */}
            <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-lg p-6 bg-white dark:bg-slate-900/50 space-y-4">
              {isEditingCanned ? (
                <form onSubmit={handleSaveCanned} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {isCreatingCanned ? 'Create Canned Comment' : 'Edit Canned Comment'}
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Title / Label
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={cannedTitle}
                        onChange={(e) => setCannedTitle(e.target.value)}
                        placeholder="e.g., Request Diagnostic Logs"
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Category
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={cannedCategory}
                        onChange={(e) => setCannedCategory(e.target.value)}
                        placeholder="e.g., Triage, Escalation, Closing"
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Comment Text
                    </label>
                    <textarea
                      rows={6}
                      required
                      maxLength={2000}
                      value={cannedBody}
                      onChange={(e) => setCannedBody(e.target.value)}
                      placeholder="Enter reusable canned comment..."
                      className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingCanned(false);
                        setIsCreatingCanned(false);
                      }}
                      className="px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white"
                    >
                      Save Comment
                    </button>
                  </div>
                </form>
              ) : activeCanned ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Canned Comment · {activeCanned.category}
                      </p>
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                        {activeCanned.title}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditCanned(activeCanned)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {confirmDeleteCannedId === activeCanned.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCannedComment(activeCanned.id);
                              setConfirmDeleteCannedId(null);
                            }}
                            className="px-3 py-1.5 text-xs font-medium rounded-md bg-red-600 text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCannedId(null)}
                            className="px-2 py-1.5 text-xs text-slate-500"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCannedId(activeCanned.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {activeCanned.body}
                    </p>
                    <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleCopy(`cc_${activeCanned.id}`, activeCanned.body)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white"
                      >
                        {copiedKey === `cc_${activeCanned.id}` ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedKey === `cc_${activeCanned.id}` ? 'Copied' : 'Copy Comment'}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-slate-500">
                    Select or create a canned comment for one-click reuse.
                  </p>
                  <button
                    type="button"
                    onClick={startCreateCanned}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 text-white"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Canned Comment
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
