import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, FileTerminal, MessageSquare, Send, Trash2, X } from 'lucide-react';
import type { ChatMessage, KnowledgeEntry, ProviderId, ProviderStatus, Runbook } from '../types';
import {
  PROVIDER_MODEL_PRESETS,
  sendAssistantApi,
  StaticBackendUnavailableError,
} from '../services/apiClient';
import { findBestKnowledgeMatch, formatKnowledgeAssistantAnswer } from '../utils/runbookUtils';

interface AssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  runbook: Runbook | null;
  messages: ChatMessage[];
  onAppendMessages: (newMsgs: ChatMessage[]) => void;
  onClearHistory: () => void;
  providers: ProviderStatus[];
  selectedProvider: ProviderId;
  selectedModel: string;
  onSelectProvider: (p: ProviderId) => void;
  onSelectModel: (m: string) => void;
  knowledgeEntries: KnowledgeEntry[];
  prefilledPrompt: string;
  onConsumePrefilledPrompt: () => void;
}

export const AssistantDrawer: React.FC<AssistantDrawerProps> = ({
  isOpen,
  onClose,
  runbook,
  messages,
  onAppendMessages,
  onClearHistory,
  providers: _providers,
  selectedProvider,
  selectedModel,
  onSelectProvider: _onSelectProvider,
  onSelectModel,
  knowledgeEntries,
  prefilledPrompt,
  onConsumePrefilledPrompt,
}) => {
  const [mode, setMode] = useState<'chat' | 'log-diagnosis'>('chat');
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const ctxProduct = runbook?.product || 'General';
  const ctxTopic = runbook?.topic || 'Troubleshooting & Triage';

  const kbMatchForContext = useMemo(
    () =>
      findBestKnowledgeMatch(knowledgeEntries, {
        product: runbook?.product || '',
        topic: runbook?.topic || '',
        queryText: input,
      }),
    [knowledgeEntries, runbook?.product, runbook?.topic, input]
  );

  const submitMessage = useCallback(
    async (messageText: string, submitMode: 'chat' | 'log-diagnosis') => {
      const trimmed = messageText.trim();
      if (!trimmed || isSending) return;

      setErrorMsg('');
      setInput('');
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: `msg_${now}_u`,
        role: 'user',
        mode: submitMode,
        content: trimmed,
        timestamp: new Date().toISOString(),
      };

      // Always check Knowledge Base first before invoking any AI model
      const matchedKb = findBestKnowledgeMatch(knowledgeEntries, {
        product: runbook?.product || '',
        topic: runbook?.topic || '',
        queryText: trimmed,
      });

      if (matchedKb) {
        const kbReply: ChatMessage = {
          id: `msg_${now + 1}_kb`,
          role: 'assistant',
          mode: submitMode,
          content: formatKnowledgeAssistantAnswer(matchedKb, trimmed),
          confidenceScore: {
            overall: 10,
            clarity: 10,
            grounding: 10,
            completeness: 9,
            rationale: 'Retrieved directly from local Knowledge Base without invoking AI.',
          },
          needsMoreDetails: false,
          clarifyingQuestions: [],
          providerUsed: 'knowledge-base',
          modelUsed: 'local-kb-retrieval',
          usedFallback: false,
          timestamp: new Date().toISOString(),
        };
        onAppendMessages([userMsg, kbReply]);
        return;
      }

      onAppendMessages([userMsg]);
      setIsSending(true);

      try {
        const reply = await sendAssistantApi({
          endpoint: submitMode === 'log-diagnosis' ? 'diagnose' : 'chat',
          message: trimmed,
          provider: selectedProvider,
          model: selectedModel,
          runbookContext: {
            product: ctxProduct,
            topic: ctxTopic,
            environmentScope: runbook?.environmentScope || 'all',
            summary: runbook?.summary || '',
            logDirectories: (runbook?.logDirectories || []).map((l) => l.path),
          },
          history: [...messages, userMsg].slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        });

        const assistantMsg: ChatMessage = {
          id: `msg_${Date.now()}_a`,
          role: 'assistant',
          mode: submitMode,
          content: reply.answer,
          confidenceScore: reply.confidenceScore,
          needsMoreDetails: reply.needsMoreDetails,
          clarifyingQuestions: reply.clarifyingQuestions,
          providerUsed: reply.providerUsed,
          modelUsed: reply.modelUsed,
          usedFallback: reply.usedFallback,
          timestamp: new Date().toISOString(),
        };
        onAppendMessages([assistantMsg]);
      } catch (err) {
        if (err instanceof StaticBackendUnavailableError) {
          const topLogs = (runbook?.logDirectories || []).slice(0, 2).map((l) => `- ${l.path}: ${l.purpose}`).join('\n');
          const topCommands = (runbook?.commands || []).slice(0, 2).map((c) => `- ${c.title}: ${c.example}`).join('\n');
          const offlineReply: ChatMessage = {
            id: `msg_${Date.now()}_local`,
            role: 'assistant',
            mode: submitMode,
            content: [
              `Live AI assistant is unavailable without a backend proxy or Settings BYOK key.${
                runbook ? ` Here are relevant local details from "${runbook.topic}":` : ''
              }`,
              topCommands ? `\nVerified Commands:\n${topCommands}` : '',
              topLogs ? `\nLog Locations:\n${topLogs}` : '',
              '\nTip: Add an API key & model in Settings (gear icon) or save entries in the Knowledge Base tab for instant answers.',
            ]
              .filter(Boolean)
              .join('\n'),
            confidenceScore: {
              overall: 6,
              clarity: 8,
              grounding: 7,
              completeness: 5,
              rationale: 'Local runbook fallback response (no AI backend connected).',
            },
            needsMoreDetails: false,
            clarifyingQuestions: [],
            providerUsed: 'local-catalog',
            modelUsed: 'offline-runbook-context',
            usedFallback: true,
            timestamp: new Date().toISOString(),
          };
          onAppendMessages([offlineReply]);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Assistant request failed.');
        }
      } finally {
        setIsSending(false);
      }
    },
    [
      ctxProduct,
      ctxTopic,
      isSending,
      knowledgeEntries,
      messages,
      onAppendMessages,
      runbook,
      selectedModel,
      selectedProvider,
    ]
  );

  useEffect(() => {
    if (isOpen && prefilledPrompt) {
      setMode('chat');
      const matched = findBestKnowledgeMatch(knowledgeEntries, {
        product: runbook?.product || '',
        topic: runbook?.topic || '',
        queryText: prefilledPrompt,
      });
      onConsumePrefilledPrompt();
      if (matched) {
        void submitMessage(prefilledPrompt, 'chat');
      } else {
        setInput(prefilledPrompt);
      }
    }
  }, [isOpen, prefilledPrompt, knowledgeEntries, runbook?.product, runbook?.topic, onConsumePrefilledPrompt, submitMessage]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  if (!isOpen) return null;

  const handleSubmit = async (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    await submitMessage(overrideText ?? input, mode);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 no-print">
      <div
        className="w-full max-w-xl bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-xl"
        role="dialog"
        aria-label="AI Troubleshooting Assistant"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              AI Troubleshooting Assistant
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {runbook ? `Context: ${runbook.product} · ${runbook.topic}` : 'General Triage & Knowledge Base'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="p-2 rounded-md text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode & Provider Switcher Bar */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setMode('chat')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                mode === 'chat'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Topic Q&amp;A
            </button>
            <button
              type="button"
              onClick={() => setMode('log-diagnosis')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                mode === 'log-diagnosis'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <FileTerminal className="w-3.5 h-3.5" />
              Diagnose Error Log
            </button>
          </div>

          {(PROVIDER_MODEL_PRESETS[selectedProvider] || []).length > 0 && (
            <select
              value={selectedModel}
              onChange={(e) => onSelectModel(e.target.value)}
              aria-label="Select assistant AI model"
              className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 max-w-[200px]"
            >
              {(PROVIDER_MODEL_PRESETS[selectedProvider] || []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id}
                </option>
              ))}
              {!(PROVIDER_MODEL_PRESETS[selectedProvider] || []).some((m) => m.id === selectedModel) &&
                selectedModel && <option value={selectedModel}>{selectedModel}</option>}
            </select>
          )}
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 py-4">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Ask targeted troubleshooting questions or switch to <strong>Diagnose Error Log</strong> to paste raw stack traces. Responses are scored out of 10 and will request missing context instead of guessing.
              </p>
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Quick prompts{runbook ? ` for ${runbook.product}` : ''}:
                </p>
                {[
                  `What are the top 3 permissions or dependencies that commonly break ${ctxTopic}?`,
                  `Give me a concise 3-line customer explanation for ${ctxTopic}.`,
                  `Which exact log file should I open first if ${ctxProduct} fails here?`,
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void handleSubmit(undefined, q)}
                    className="w-full text-left px-3.5 py-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 text-slate-700 dark:text-slate-300 bg-slate-50/50 dark:bg-slate-900/50 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg p-4 space-y-2.5 text-sm ${
                  msg.role === 'user'
                    ? 'bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 ml-8'
                    : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mr-4'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    {msg.role === 'user' ? (
                      msg.mode === 'log-diagnosis' ? 'Pasted Error Log' : 'You'
                    ) : msg.providerUsed === 'knowledge-base' ? (
                      <>
                        <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Knowledge Base (Direct Match)</span>
                      </>
                    ) : (
                      'Assistant'
                    )}
                  </span>
                  {msg.role === 'assistant' && msg.confidenceScore && (
                    <span className="font-mono tabular-nums">
                      Score: {msg.confidenceScore.overall}/10
                    </span>
                  )}
                </div>

                {msg.needsMoreDetails && (
                  <div className="flex items-start gap-2 p-2.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Accuracy not assured: more context is needed before applying changes.
                    </span>
                  </div>
                )}

                <div className="whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                  {msg.content}
                </div>

                {msg.clarifyingQuestions && msg.clarifyingQuestions.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Clarifying questions needed:
                    </p>
                    <ul className="space-y-1">
                      {msg.clarifyingQuestions.map((cq, i) => (
                        <li key={i}>
                          <button
                            type="button"
                            onClick={() => setInput((prev) => (prev ? `${prev}\n${cq} ` : `${cq} `))}
                            className="text-left text-xs text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            {i + 1}. {cq}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))
          )}

          {isSending && (
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 mr-4 space-y-2 animate-pulse">
              <div className="h-3 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-3 w-full bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-3 w-4/5 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-2"
        >
          {kbMatchForContext && (
            <div className="px-2.5 py-1.5 rounded border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                Knowledge Base match: <strong>{kbMatchForContext.topicName}</strong> (will answer directly without AI)
              </span>
            </div>
          )}
          <textarea
            rows={mode === 'log-diagnosis' ? 5 : 2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && mode === 'chat') {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={
              mode === 'log-diagnosis'
                ? 'Paste raw error stack trace, Tableau log snippet, Salesforce Flow error email, or journalctl output...'
                : runbook
                ? `Ask about ${runbook.product} — ${runbook.topic}...`
                : 'Ask a troubleshooting question or search Knowledge Base...'
            }
            className={`w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 ${
              mode === 'log-diagnosis' ? 'font-mono text-xs' : ''
            }`}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {mode === 'log-diagnosis' ? 'Includes active product & log path context' : 'Press Enter to send'}
            </span>
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              {mode === 'log-diagnosis' ? 'Diagnose Log' : 'Send'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
