import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, FileTerminal, MessageSquare, Send, Trash2, X } from 'lucide-react';
import type { ChatMessage, ProviderId, ProviderStatus, Runbook } from '../types';
import { sendAssistantApi } from '../services/apiClient';

interface AssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  runbook: Runbook;
  messages: ChatMessage[];
  onAppendMessages: (newMsgs: ChatMessage[]) => void;
  onClearHistory: () => void;
  providers: ProviderStatus[];
  selectedProvider: ProviderId;
  onSelectProvider: (p: ProviderId) => void;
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
  providers,
  selectedProvider,
  onSelectProvider,
  prefilledPrompt,
  onConsumePrefilledPrompt,
}) => {
  const [mode, setMode] = useState<'chat' | 'log-diagnosis'>('chat');
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && prefilledPrompt) {
      setMode('chat');
      setInput(prefilledPrompt);
      onConsumePrefilledPrompt();
    }
  }, [isOpen, prefilledPrompt, onConsumePrefilledPrompt]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  if (!isOpen) return null;

  const handleSubmit = async (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const messageText = (overrideText ?? input).trim();
    if (!messageText || isSending) return;

    setErrorMsg('');
    setInput('');
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      mode,
      content: messageText,
      timestamp: new Date().toISOString(),
    };
    onAppendMessages([userMsg]);
    setIsSending(true);

    try {
      const reply = await sendAssistantApi({
        endpoint: mode === 'log-diagnosis' ? 'diagnose' : 'chat',
        message: messageText,
        provider: selectedProvider,
        runbookContext: {
          product: runbook.product,
          topic: runbook.topic,
          environmentScope: runbook.environmentScope,
          summary: runbook.summary,
          logDirectories: runbook.logDirectories.map((l) => l.path),
        },
        history: [...messages, userMsg].slice(-6).map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        mode,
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
      setErrorMsg(err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setIsSending(false);
    }
  };

  const activeProviderMeta = providers.find((p) => p.id === selectedProvider);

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
              Context: {runbook.product} · {runbook.topic}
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

          <div className="flex items-center gap-2">
            <label htmlFor="drawer-provider" className="text-xs text-slate-500 dark:text-slate-400">
              Provider:
            </label>
            <select
              id="drawer-provider"
              value={selectedProvider}
              onChange={(e) => onSelectProvider(e.target.value as ProviderId)}
              className="px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} {p.configured ? '' : '(Set Secret)'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Provider Routing Transparency Note */}
        {activeProviderMeta && (
          <div className="px-5 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-950/40">
            <span className="font-mono">
              {activeProviderMeta.primaryModel}
              {activeProviderMeta.fallbackModel ? ` -> ${activeProviderMeta.fallbackModel} on 429` : ''}
            </span>
            <span> · Keys stay secured on the server via Settings &gt; Secrets.</span>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 py-4">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Ask targeted troubleshooting questions or switch to <strong>Diagnose Error Log</strong> to paste raw stack traces. Responses are scored out of 10 and will request missing context instead of guessing.
              </p>
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Quick prompts for {runbook.product}:
                </p>
                {[
                  `What are the top 3 permissions or dependencies that commonly break ${runbook.topic}?`,
                  `Give me a concise 3-line customer explanation for ${runbook.topic}.`,
                  `Which exact log file should I open first if ${runbook.product} fails here?`,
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
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {msg.role === 'user'
                      ? msg.mode === 'log-diagnosis'
                        ? 'Pasted Error Log'
                        : 'You'
                      : 'Assistant'}
                  </span>
                  {msg.role === 'assistant' && msg.confidenceScore && (
                    <span className="font-mono tabular-nums">
                      Score: {msg.confidenceScore.overall}/10 · {msg.modelUsed}
                      {msg.usedFallback ? ' (Fallback)' : ''}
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
                : `Ask about ${runbook.product} — ${runbook.topic}...`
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
