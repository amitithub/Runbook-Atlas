import React, { useMemo, useState } from 'react';
import { Check, Copy, Edit3, Mail, MessageCircle, Plus, Trash2 } from 'lucide-react';
import type { CustomerTemplate, Runbook } from '../types';
import { interpolateTemplate } from '../utils/runbookUtils';

interface TemplatesStudioProps {
  templates: CustomerTemplate[];
  activeRunbook: Runbook | null;
  ownerId: string;
  onCreateTemplate: (tpl: CustomerTemplate) => void;
  onUpdateTemplate: (tpl: CustomerTemplate) => void;
  onDeleteTemplate: (id: string) => void;
}

export const TemplatesStudio: React.FC<TemplatesStudioProps> = ({
  templates,
  activeRunbook,
  ownerId,
  onCreateTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
}) => {
  const [channelFilter, setChannelFilter] = useState<'all' | 'email' | 'chat'>('all');
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id || '');
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Live fill variables for customer copy-and-send
  const [customerName, setCustomerName] = useState('Alex');
  const [ticketId, setTicketId] = useState('CASE-48219');
  const [agentName, setAgentName] = useState('Support Engineering');
  const [nextStep, setNextStep] = useState(
    activeRunbook?.troubleshooting?.[0]?.steps?.[0] ||
      'Verify permissions and share the relevant diagnostic log snippet.'
  );

  // Editor form state
  const [formName, setFormName] = useState('');
  const [formChannel, setFormChannel] = useState<'email' | 'chat'>('email');
  const [formCategory, setFormCategory] = useState('General Support');
  const [formSubject, setFormSubject] = useState('');
  const [formBody, setFormBody] = useState('');

  const filteredTemplates = useMemo(() => {
    if (channelFilter === 'all') return templates;
    return templates.filter((t) => t.channel === channelFilter);
  }, [templates, channelFilter]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedId) || filteredTemplates[0] || templates[0] || null,
    [templates, filteredTemplates, selectedId]
  );

  const templateVars = useMemo<Record<string, string>>(
    () => ({
      customer_name: customerName,
      ticket_id: ticketId,
      agent_name: agentName,
      next_step: nextStep,
      product: activeRunbook?.product || 'Platform',
      topic: activeRunbook?.topic || 'Configuration & Triage',
      summary: activeRunbook?.summary || 'We reviewed the topic and identified the key operational steps.',
      official_link: activeRunbook?.helpLinks?.[0]?.url || 'https://help.salesforce.com/s/',
    }),
    [customerName, ticketId, agentName, nextStep, activeRunbook]
  );

  const renderedSubject = activeTemplate
    ? interpolateTemplate(activeTemplate.subject || '', templateVars)
    : '';
  const renderedBody = activeTemplate ? interpolateTemplate(activeTemplate.body, templateVars) : '';

  const startCreate = () => {
    setIsCreating(true);
    setIsEditing(true);
    setFormName('');
    setFormChannel(channelFilter === 'chat' ? 'chat' : 'email');
    setFormCategory(activeRunbook?.product || 'General Support');
    setFormSubject('[{{ticket_id}}] {{product}} — {{topic}}');
    setFormBody(
      'Hi {{customer_name}},\n\nRegarding {{product}} ({{topic}}):\n{{summary}}\n\nNext step:\n{{next_step}}\n\nOfficial reference: {{official_link}}\n\nRegards,\n{{agent_name}}'
    );
  };

  const startEdit = (tpl: CustomerTemplate) => {
    setIsCreating(false);
    setIsEditing(true);
    setFormName(tpl.name);
    setFormChannel(tpl.channel);
    setFormCategory(tpl.category);
    setFormSubject(tpl.subject || '');
    setFormBody(tpl.body);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formBody.trim()) return;
    const now = new Date().toISOString();

    if (isCreating) {
      const created: CustomerTemplate = {
        id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ownerId,
        name: formName.trim(),
        channel: formChannel,
        category: formCategory.trim() || 'General',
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
        channel: formChannel,
        category: formCategory.trim() || 'General',
        subject: formChannel === 'email' ? formSubject.trim() : '',
        body: formBody.trim(),
        updatedAt: now,
      });
    }
    setIsEditing(false);
    setIsCreating(false);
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
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Customer Response Templates
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Create, edit, and copy ready-to-send Email and Chat responses auto-populated from your active runbook.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
            {(['all', 'email', 'chat'] as const).map((ch) => (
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

          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            New Template
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Template List */}
        <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {filteredTemplates.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No templates found for this channel.
              </p>
              <button
                type="button"
                onClick={startCreate}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Create your first template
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
                      <span className="truncate">{tpl.category}</span>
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
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {isCreating ? 'Create Customer Template' : 'Edit Customer Template'}
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {'{{customer_name}} {{product}} {{topic}} {{summary}} {{official_link}}'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Template Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g., Data 360 Zero-Copy Permission Fix"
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
                    <option value="email">Email</option>
                    <option value="chat">Chat</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                {formChannel === 'email' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Email Subject
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={formSubject}
                      onChange={(e) => setFormSubject(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Response Body
                </label>
                <textarea
                  rows={9}
                  required
                  maxLength={4000}
                  value={formBody}
                  onChange={(e) => setFormBody(e.target.value)}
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
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeTemplate.channel === 'email' ? 'Email Template' : 'Chat Template'} ·{' '}
                    {activeTemplate.category}
                  </p>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {activeTemplate.name}
                  </h2>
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

              {/* Dynamic Fill Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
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
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Rendered Ready-to-Send Preview */}
              <div className="space-y-3">
                {activeTemplate.channel === 'email' && (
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
                      {copiedKey === 'subj' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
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
                      Populated from active runbook: {activeRunbook ? `${activeRunbook.product} — ${activeRunbook.topic}` : 'None'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          'body',
                          activeTemplate.channel === 'email'
                            ? `Subject: ${renderedSubject}\n\n${renderedBody}`
                            : renderedBody
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'body' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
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
            <p className="text-sm text-slate-500">Select or create a template to preview.</p>
          )}
        </div>
      </div>
    </div>
  );
};
