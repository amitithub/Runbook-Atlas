import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import { SEED_RUNBOOKS, TOPIC_PRESETS } from './data/seedData';
import type {
  CannedComment,
  ChatMessage,
  CustomerTemplate,
  EnvironmentScope,
  KnowledgeEntry,
  ProviderId,
  ProviderStatus,
  Runbook,
} from './types';
import {
  buildOfflineFallbackRunbook,
  buildRunbookFromKnowledgeEntry,
  createBlankRunbook,
  findBestKnowledgeMatch,
  findBestRunbookMatch,
} from './utils/runbookUtils';
import {
  fetchProviders,
  generateRunbookApi,
  getDefaultModelForProvider,
  loadSelectedModelPref,
  loadSessionByokConfig,
  PROVIDER_MODEL_PRESETS,
  saveSelectedModelPref,
  saveSessionByokConfig,
  StaticBackendUnavailableError,
} from './services/apiClient';
import {
  createCloudCannedComment,
  createCloudRunbook,
  createCloudTemplate,
  createCloudKnowledge,
  deleteCloudCannedComment,
  deleteCloudRunbook,
  deleteCloudTemplate,
  deleteCloudKnowledge,
  loadLocalCannedComments,
  loadLocalChats,
  loadLocalRunbooks,
  loadLocalTemplates,
  loadLocalKnowledge,
  saveLocalCannedComments,
  saveLocalChats,
  saveLocalRunbooks,
  saveLocalTemplates,
  saveLocalKnowledge,
  subscribeUserCannedComments,
  subscribeUserRunbooks,
  subscribeUserTemplates,
  subscribeUserKnowledge,
  updateCloudCannedComment,
  updateCloudRunbook,
  updateCloudRunbookChecklist,
  updateCloudTemplate,
  updateCloudKnowledge,
} from './services/storageService';
import { RunbookView } from './components/RunbookView';
import { RunbookEditorModal } from './components/RunbookEditorModal';
import { TemplatesStudio } from './components/TemplatesStudio';
import { KnowledgeStudio } from './components/KnowledgeStudio';
import { AssistantDrawer } from './components/AssistantDrawer';
import { ExtensionsHub } from './components/ExtensionsHub';
import { SettingsModal } from './components/SettingsModal';
import { ThreeBackgroundCanvas } from './components/ThreeBackgroundCanvas';

type WorkspaceTab = 'runbooks' | 'templates' | 'knowledge' | 'extensions';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('runbooks');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Auth & Sync state (F-11)
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');

  // Runbooks, Templates, Canned Comments & Knowledge CRUD state
  const [runbooks, setRunbooks] = useState<Runbook[]>(() => loadLocalRunbooks());
  const [templates, setTemplates] = useState<CustomerTemplate[]>(() => loadLocalTemplates());
  const [cannedComments, setCannedComments] = useState<CannedComment[]>(() =>
    loadLocalCannedComments()
  );
  const [knowledgeEntries, setKnowledgeEntries] = useState<KnowledgeEntry[]>(() => loadLocalKnowledge());
  // Default view shows placeholder only and does not auto-open previous runbooks
  const [activeRunbookId, setActiveRunbookId] = useState<string>('');

  const handleCreateKnowledge = async (entry: KnowledgeEntry) => {
    if (user) {
      await createCloudKnowledge(user.uid, { ...entry, ownerId: user.uid });
    } else {
      setKnowledgeEntries((prev) => {
        const next = [entry, ...prev];
        saveLocalKnowledge(next);
        return next;
      });
    }
  };

  const handleUpdateKnowledge = async (entry: KnowledgeEntry) => {
    if (user) {
      await updateCloudKnowledge(user.uid, entry);
    } else {
      setKnowledgeEntries((prev) => {
        const next = prev.map((e) => (e.id === entry.id ? entry : e));
        saveLocalKnowledge(next);
        return next;
      });
    }
  };

  const handleDeleteKnowledge = async (id: string) => {
    if (user) {
      await deleteCloudKnowledge(user.uid, id);
    } else {
      setKnowledgeEntries((prev) => {
        const next = prev.filter((e) => e.id !== id);
        saveLocalKnowledge(next);
        return next;
      });
    }
  };

  // Lookup & Filter state (starts empty so inputs show placeholders only)
  const [searchQuery, setSearchQuery] = useState('');
  const [productInput, setProductInput] = useState('');
  const [topicInput, setTopicInput] = useState('');
  const [envInput, setEnvInput] = useState<EnvironmentScope>('all');
  const [osFilter, setOsFilter] = useState<EnvironmentScope>('all');
  const [isGenerating, setIsGenerating] = useState(false);
  const [bannerError, setBannerError] = useState('');
  const [bannerNotice, setBannerNotice] = useState('');

  // Providers & Settings modal state
  const [providers, setProviders] = useState<ProviderStatus[]>([
    {
      id: 'gemini',
      label: 'Gemini Free Tier (Default)',
      configured: true,
      primaryModel: 'gemini-4-hydrogen',
      fallbackModel: 'gemini-3.1-flash-lite',
      description: 'Default free-tier Gemini with automatic 429 fallback.',
    },
  ]);
  const [selectedProvider, setSelectedProvider] = useState<ProviderId>(
    () => loadSessionByokConfig()?.provider || 'gemini'
  );
  const [selectedModel, setSelectedModel] = useState<string>(() =>
    loadSelectedModelPref(loadSessionByokConfig()?.provider || 'gemini')
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const handleSelectProvider = (prov: ProviderId) => {
    setSelectedProvider(prov);
    const nextModel = loadSelectedModelPref(prov) || getDefaultModelForProvider(prov);
    setSelectedModel(nextModel);
  };

  const handleSelectModel = (modelId: string) => {
    setSelectedModel(modelId);
    saveSelectedModelPref(selectedProvider, modelId);
  };

  // Assistant Drawer state (F-08, F-09)
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [prefilledPrompt, setPrefilledPrompt] = useState('');
  const [chatsByRunbook, setChatsByRunbook] = useState<Record<string, ChatMessage[]>>(() =>
    loadLocalChats()
  );

  // Runbook CRUD editor modal state
  const [editingRunbook, setEditingRunbook] = useState<{ runbook: Runbook; isNew: boolean } | null>(
    null
  );

  // Apply Light/Dark theme cleanly on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('runbook_atlas_theme', theme);
    } catch {
      // Ignore private mode
    }
  }, [theme]);

  // Read optional ?q= query from Browser Extension / Bookmarklet
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q')?.trim();
    if (q) {
      setTopicInput(q);
    }
  }, []);

  // Load configured server providers
  useEffect(() => {
    void fetchProviders().then((list) => {
      if (list.length > 0) setProviders(list);
    });
  }, []);

  // Listen to Firebase Auth changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe to Firestore when signed in; otherwise persist locally
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setRunbooks(loadLocalRunbooks());
      setTemplates(loadLocalTemplates());
      setCannedComments(loadLocalCannedComments());
      setKnowledgeEntries(loadLocalKnowledge());
      return;
    }

    // Signed-in users start with their own Firestore records (empty placeholders only; no auto-seeded sample data)
    setProductInput('');
    setTopicInput('');
    setEnvInput('all');

    const unsubRunbooks = subscribeUserRunbooks(
      user.uid,
      (cloudRunbooks) => {
        setRunbooks(cloudRunbooks);
        setActiveRunbookId((curr) => (cloudRunbooks.some((r) => r.id === curr) ? curr : ''));
      },
      (err) => setSyncNotice(`Cloud sync error: ${err.message}`)
    );

    const unsubTemplates = subscribeUserTemplates(
      user.uid,
      (cloudTemplates) => {
        setTemplates(cloudTemplates);
      },
      (err) => setSyncNotice(`Template sync error: ${err.message}`)
    );

    const unsubCanned = subscribeUserCannedComments(
      user.uid,
      (cloudComments) => {
        setCannedComments(cloudComments);
      },
      (err) => setSyncNotice(`Canned comment sync error: ${err.message}`)
    );

    const unsubKnowledge = subscribeUserKnowledge(
      user.uid,
      (cloudKnowledge) => {
        setKnowledgeEntries(cloudKnowledge);
      },
      (err) => setSyncNotice(`Knowledge sync error: ${err.message}`)
    );

    return () => {
      unsubRunbooks();
      unsubTemplates();
      unsubCanned();
      unsubKnowledge();
    };
  }, [user, authReady]);

  // Persist local chats
  useEffect(() => {
    saveLocalChats(chatsByRunbook);
  }, [chatsByRunbook]);

  const activeRunbook = useMemo(
    () => (activeRunbookId ? runbooks.find((r) => r.id === activeRunbookId) || null : null),
    [runbooks, activeRunbookId]
  );

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return runbooks;
    return runbooks.filter(
      (r) =>
        r.product.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q)
    );
  }, [runbooks, searchQuery]);

  // --- Runbook CRUD Handlers (F-05) ---
  const persistNewRunbook = useCallback(
    async (rb: Runbook) => {
      if (user) {
        await createCloudRunbook(user.uid, { ...rb, ownerId: user.uid });
      } else {
        setRunbooks((prev) => {
          const next = [rb, ...prev];
          saveLocalRunbooks(next);
          return next;
        });
      }
      setActiveRunbookId(rb.id);
      setActiveTab('runbooks');
      setOsFilter('all');
    },
    [user]
  );

  const persistUpdatedRunbook = useCallback(
    async (updated: Runbook) => {
      if (user) {
        await updateCloudRunbook(user.uid, updated);
      } else {
        setRunbooks((prev) => {
          const next = prev.map((r) => (r.id === updated.id ? updated : r));
          saveLocalRunbooks(next);
          return next;
        });
      }
    },
    [user]
  );

  const persistDeleteRunbook = useCallback(
    async (id: string) => {
      if (user) {
        await deleteCloudRunbook(user.uid, id);
        setActiveRunbookId((curr) => (curr === id ? '' : curr));
      } else {
        setRunbooks((prev) => {
          const next = prev.filter((r) => r.id !== id);
          const safeNext = next.length > 0 ? next : SEED_RUNBOOKS;
          saveLocalRunbooks(safeNext);
          setActiveRunbookId((curr) => (curr === id ? '' : curr));
          return safeNext;
        });
      }
    },
    [user]
  );

  const kbMatchPreview = useMemo(
    () =>
      findBestKnowledgeMatch(knowledgeEntries, {
        product: productInput,
        topic: topicInput,
      }),
    [knowledgeEntries, productInput, topicInput]
  );

  // --- AI Runbook Generation & KB Fallback Handler (F-01, F-02, F-08) ---
  const handleGenerateRunbook = async (e?: React.FormEvent, extraContext?: string) => {
    e?.preventDefault();
    const product = productInput.trim();
    const topic = topicInput.trim();
    if (!product || !topic || isGenerating) {
      setBannerError('Please enter both a Product name and a Topic to generate a runbook.');
      return;
    }

    setBannerError('');
    setBannerNotice('');
    setIsGenerating(true);
    setActiveTab('runbooks');

    try {
      // 1. Always check Knowledge Base first before calling any AI model
      const matchedKb = findBestKnowledgeMatch(knowledgeEntries, { product, topic });
      if (matchedKb && !extraContext) {
        const kbRunbook = buildRunbookFromKnowledgeEntry(matchedKb, {
          product,
          topic,
          environmentScope: envInput,
          ownerId: user?.uid || 'guest',
        });
        await persistNewRunbook(kbRunbook);
        setBannerNotice(
          `Loaded directly from Knowledge Base ("${matchedKb.topicName}") without invoking an AI model.`
        );
        return;
      }

      // 2. Call AI generation API (with automatic session BYOK fallback on static hosting)
      try {
        const generated = await generateRunbookApi({
          product,
          topic,
          environmentScope: envInput,
          extraContext,
          provider: selectedProvider,
          model: selectedModel,
        });
        await persistNewRunbook({
          ...generated,
          ownerId: user?.uid || 'guest',
        });
      } catch (apiErr) {
        if (apiErr instanceof StaticBackendUnavailableError) {
          // 3. Static host (405/404) without BYOK key: check saved/seed runbooks first, else local blueprint
          const matchedExisting = findBestRunbookMatch(runbooks, { product, topic });
          if (matchedExisting && !extraContext) {
            setActiveRunbookId(matchedExisting.id);
            setOsFilter('all');
            setBannerNotice(
              `Opened matching guide "${matchedExisting.topic}" from your library (static hosting mode — add a BYOK key in Settings for live AI generation).`
            );
            return;
          }

          const localBlueprint = buildOfflineFallbackRunbook({
            product,
            topic,
            environmentScope: envInput,
            ownerId: user?.uid || 'guest',
          });
          await persistNewRunbook(localBlueprint);
          setBannerNotice(
            'Live AI endpoint unavailable on static hosting (no backend proxy configured). Created a local reference blueprint — add a BYOK key in Settings or save verified snippets in Knowledge Base.'
          );
          return;
        }
        throw apiErr;
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to generate runbook.');
    } finally {
      setIsGenerating(false);
    }
  };

  // --- Checklist Handlers (F-10) ---
  const handleToggleChecklistStep = async (stepId: string) => {
    if (!activeRunbook) return;
    const exists = activeRunbook.completedStepIds.includes(stepId);
    const nextSteps = exists
      ? activeRunbook.completedStepIds.filter((s) => s !== stepId)
      : [...activeRunbook.completedStepIds, stepId];

    if (user) {
      await updateCloudRunbookChecklist(user.uid, activeRunbook.id, nextSteps);
    } else {
      const updated = { ...activeRunbook, completedStepIds: nextSteps, updatedAt: new Date().toISOString() };
      setRunbooks((prev) => {
        const next = prev.map((r) => (r.id === updated.id ? updated : r));
        saveLocalRunbooks(next);
        return next;
      });
    }
  };

  const handleResetChecklist = async () => {
    if (!activeRunbook) return;
    if (user) {
      await updateCloudRunbookChecklist(user.uid, activeRunbook.id, []);
    } else {
      const updated = { ...activeRunbook, completedStepIds: [], updatedAt: new Date().toISOString() };
      setRunbooks((prev) => {
        const next = prev.map((r) => (r.id === updated.id ? updated : r));
        saveLocalRunbooks(next);
        return next;
      });
    }
  };

  // --- Template CRUD Handlers (F-07) ---
  const handleCreateTemplate = async (tpl: CustomerTemplate) => {
    if (user) {
      await createCloudTemplate(user.uid, { ...tpl, ownerId: user.uid });
    } else {
      setTemplates((prev) => {
        const next = [tpl, ...prev];
        saveLocalTemplates(next);
        return next;
      });
    }
  };

  const handleUpdateTemplate = async (tpl: CustomerTemplate) => {
    if (user) {
      await updateCloudTemplate(user.uid, tpl);
    } else {
      setTemplates((prev) => {
        const next = prev.map((t) => (t.id === tpl.id ? tpl : t));
        saveLocalTemplates(next);
        return next;
      });
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (user) {
      await deleteCloudTemplate(user.uid, id);
    } else {
      setTemplates((prev) => {
        const next = prev.filter((t) => t.id !== id);
        saveLocalTemplates(next);
        return next;
      });
    }
  };

  // --- Canned Comments CRUD Handlers ---
  const handleCreateCannedComment = async (comment: CannedComment) => {
    if (user) {
      await createCloudCannedComment(user.uid, { ...comment, ownerId: user.uid });
    } else {
      setCannedComments((prev) => {
        const next = [comment, ...prev];
        saveLocalCannedComments(next);
        return next;
      });
    }
  };

  const handleUpdateCannedComment = async (comment: CannedComment) => {
    if (user) {
      await updateCloudCannedComment(user.uid, comment);
    } else {
      setCannedComments((prev) => {
        const next = prev.map((c) => (c.id === comment.id ? comment : c));
        saveLocalCannedComments(next);
        return next;
      });
    }
  };

  const handleDeleteCannedComment = async (id: string) => {
    if (user) {
      await deleteCloudCannedComment(user.uid, id);
    } else {
      setCannedComments((prev) => {
        const next = prev.filter((c) => c.id !== id);
        saveLocalCannedComments(next);
        return next;
      });
    }
  };

  const handleAuthToggle = async () => {
    setSyncNotice('');
    try {
      if (user) {
        await signOutUser();
      } else {
        await signInWithGoogle();
      }
    } catch (err) {
      setSyncNotice(err instanceof Error ? err.message : 'Sign-in could not be completed.');
    }
  };

  const chatScopeId = activeRunbook?.id || 'general';
  const activeMessages = chatsByRunbook[chatScopeId] || [];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-gradient-to-b dark:from-[#060b1f] dark:via-[#0b132b] dark:to-[#040711] text-slate-900 dark:text-slate-100 relative">
      <ThreeBackgroundCanvas theme={theme} />
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur flex items-center justify-between gap-8 no-print">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((o) => !o)}
            className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle library sidebar"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('runbooks');
            }}
            className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            Runbook Atlas
          </a>
        </div>

        {/* Zone 2: Concise Single-Line Nav Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          {(
            [
              { id: 'runbooks', label: 'Runbooks' },
              { id: 'templates', label: 'Templates' },
              { id: 'knowledge', label: 'Knowledge Base' },
              { id: 'extensions', label: 'Extensions' },
            ] as const
          ).map((nav) => (
            <button
              key={nav.id}
              type="button"
              onClick={() => setActiveTab(nav.id)}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === nav.id
                  ? 'border-blue-700 dark:border-blue-400 text-slate-900 dark:text-slate-100'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {nav.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Primary Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Configure BYOK API Keys"
            aria-label="Configure BYOK API Keys"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsAssistantOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Ask Assistant
          </button>
        </div>
      </header>

      {/* Mobile nav backdrop */}
      {mobileNavOpen && (
        <div
          role="presentation"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 top-14 z-30 bg-slate-900/60 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Main Workspace Frame: 264px Sidebar + Operational Canvas */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Left Sidebar Library */}
        <aside
          className={`${
            mobileNavOpen ? 'fixed inset-y-14 left-0 z-40 block shadow-2xl' : 'hidden'
          } lg:block lg:static w-[264px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex flex-col justify-between no-print`}
        >
          <div className="p-4 space-y-5 overflow-y-auto max-h-[calc(100vh-3.5rem)] flex flex-col h-full bg-white dark:bg-[#0F172A]">
            {/* Mobile Workspace Switcher */}
            <div className="md:hidden grid grid-cols-2 gap-1.5 pb-3 border-b border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'runbooks', label: 'Runbooks' },
                  { id: 'templates', label: 'Templates' },
                  { id: 'knowledge', label: 'Knowledge Base' },
                  { id: 'extensions', label: 'Extensions' },
                ] as const
              ).map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(nav.id);
                    setMobileNavOpen(false);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded text-center ${
                    activeTab === nav.id
                      ? 'bg-blue-700 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {nav.label}
                </button>
              ))}
            </div>

            {/* Library Search & Manual Create */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Runbook Library
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const blank = createBlankRunbook(user?.uid || 'guest', '', '', 'all');
                    blank.summary = '';
                    setEditingRunbook({ runbook: blank, isNew: true });
                    setMobileNavOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" /> Manual
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter saved topics..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Saved Runbooks List */}
            <div className="flex-1 space-y-1 overflow-y-auto">
              {filteredLibrary.map((rb) => {
                const isActive = activeTab === 'runbooks' && activeRunbook?.id === rb.id;
                return (
                  <button
                    key={rb.id}
                    type="button"
                    onClick={() => {
                      setActiveRunbookId(rb.id);
                      setProductInput(rb.product);
                      setTopicInput(rb.topic);
                      setEnvInput(rb.environmentScope);
                      setActiveTab('runbooks');
                      setMobileNavOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-md transition-colors space-y-0.5 ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100 border border-blue-200 dark:border-blue-900'
                        : 'hover:bg-slate-200/60 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold truncate">{rb.product}</span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                        {rb.confidenceScore.overall}/10
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {rb.topic}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Sync Account & Theme Controls */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 truncate">
                  {user ? (
                    <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <CloudOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  <span className="truncate">
                    {user ? user.email || 'Synced' : 'Local browser only'}
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAuthToggle}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {user ? <LogOut className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
                  {user ? 'Sign Out' : 'Sign In to Sync'}
                </button>
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  className="p-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                  aria-label="Toggle light and dark theme"
                >
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>
              </div>
              {syncNotice && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400 break-words">
                  {syncNotice}
                </p>
              )}
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 overflow-y-auto">
          <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
            {activeTab === 'runbooks' && (
              <>
                {/* Structured Product + Topic Generator Bar (F-01, F-04, F-08) */}
                <section className="border border-slate-200 dark:border-slate-800 rounded-lg p-5 bg-slate-50/60 dark:bg-slate-900/50 space-y-4 no-print">
                  <form
                    onSubmit={(e) => void handleGenerateRunbook(e)}
                    className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                  >
                    <div className="md:col-span-3">
                      <label
                        htmlFor="product-input"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Product / Platform
                      </label>
                      <input
                        id="product-input"
                        type="text"
                        required
                        value={productInput}
                        onChange={(e) => setProductInput(e.target.value)}
                        placeholder="Tableau Next, Data 360, Linux..."
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <label
                        htmlFor="topic-input"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Topic or Issue to Simplify
                      </label>
                      <input
                        id="topic-input"
                        type="text"
                        required
                        value={topicInput}
                        onChange={(e) => setTopicInput(e.target.value)}
                        placeholder="e.g., TSM backup, DMO mapping, Flow limits..."
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label
                        htmlFor="env-input"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Environment
                      </label>
                      <select
                        id="env-input"
                        value={envInput}
                        onChange={(e) => setEnvInput(e.target.value as EnvironmentScope)}
                        className="w-full px-2.5 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      >
                        <option value="all">All</option>
                        <option value="mac">Mac</option>
                        <option value="linux">Linux</option>
                        <option value="windows">Windows</option>
                      </select>
                    </div>
                    <div className="md:col-span-3 flex gap-2">
                      <button
                        type="submit"
                        disabled={isGenerating}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="w-4 h-4" />
                        {isGenerating ? 'Generating...' : 'Generate Guide'}
                      </button>
                    </div>
                  </form>

                  {/* Enterprise Quick-Pick Presets & Provider Selection */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-slate-600 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Quick Topics:
                      </span>
                      {TOPIC_PRESETS.map((preset) => (
                        <button
                          key={`${preset.product}-${preset.topic}`}
                          type="button"
                          onClick={() => {
                            setProductInput(preset.product);
                            setTopicInput(preset.topic);
                            setEnvInput(preset.os);
                          }}
                          className="hover:text-blue-700 dark:hover:text-blue-400 underline-offset-2 hover:underline whitespace-nowrap"
                        >
                          {preset.product}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
                      <label htmlFor="provider-select" className="font-medium text-slate-700 dark:text-slate-300">
                        AI:
                      </label>
                      <select
                        id="provider-select"
                        value={selectedProvider}
                        onChange={(e) => handleSelectProvider(e.target.value as ProviderId)}
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-xs"
                      >
                        <option value="gemini">Gemini</option>
                        <option value="openrouter">OpenRouter</option>
                        <option value="custom">Custom</option>
                      </select>

                      {(PROVIDER_MODEL_PRESETS[selectedProvider] || []).length > 0 ? (
                        <select
                          id="model-select"
                          aria-label="Select AI model"
                          value={
                            (PROVIDER_MODEL_PRESETS[selectedProvider] || []).some(
                              (m) => m.id === selectedModel
                            )
                              ? selectedModel
                              : '__custom__'
                          }
                          onChange={(e) => {
                            if (e.target.value === '__custom__') {
                              setIsSettingsOpen(true);
                            } else {
                              handleSelectModel(e.target.value);
                            }
                          }}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-xs font-mono max-w-[210px]"
                        >
                          {(PROVIDER_MODEL_PRESETS[selectedProvider] || []).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.id}
                            </option>
                          ))}
                          {!(PROVIDER_MODEL_PRESETS[selectedProvider] || []).some(
                            (m) => m.id === selectedModel
                          ) &&
                            selectedModel && <option value={selectedModel}>{selectedModel}</option>}
                          <option value="__custom__">Custom model...</option>
                        </select>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsSettingsOpen(true)}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 text-xs font-mono"
                        >
                          {selectedModel || 'Configure model...'}
                        </button>
                      )}
                    </div>
                  </div>

                  {kbMatchPreview && (
                    <div className="px-3 py-2 rounded-md border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Knowledge Base match ready: <strong>{kbMatchPreview.topicName}</strong> — clicking Generate Guide will load directly from your Knowledge Base without calling AI.
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleGenerateRunbook()}
                        className="font-medium underline underline-offset-2 hover:text-emerald-950 dark:hover:text-emerald-100 whitespace-nowrap"
                      >
                        Load from KB now
                      </button>
                    </div>
                  )}

                  {bannerNotice && (
                    <div className="p-3 rounded-md border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2">
                      <span>{bannerNotice}</span>
                      <button
                        type="button"
                        onClick={() => setBannerNotice('')}
                        className="text-blue-700 dark:text-blue-300 hover:underline shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {bannerError && (
                    <div className="p-3 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                      {bannerError}
                    </div>
                  )}
                </section>

                {/* Skeleton Loader or Active Runbook */}
                {isGenerating ? (
                  <div className="space-y-6 animate-pulse">
                    <div className="h-8 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                      <div className="lg:col-span-5 h-20 bg-slate-200 dark:bg-slate-800 rounded-md" />
                      <div className="lg:col-span-7 h-20 bg-slate-200 dark:bg-slate-800 rounded-md" />
                    </div>
                    <div className="h-44 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="h-52 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                      <div className="h-52 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                    </div>
                  </div>
                ) : activeRunbook ? (
                  <RunbookView
                    runbook={activeRunbook}
                    theme={theme}
                    osFilter={osFilter}
                    onOsFilterChange={setOsFilter}
                    onToggleStep={(stepId) => void handleToggleChecklistStep(stepId)}
                    onResetChecklist={() => void handleResetChecklist()}
                    onEdit={() => setEditingRunbook({ runbook: activeRunbook, isNew: false })}
                    onDelete={() => void persistDeleteRunbook(activeRunbook.id)}
                    onAskAboutStep={(prompt) => {
                      setPrefilledPrompt(prompt);
                      setIsAssistantOpen(true);
                    }}
                    onRefineWithDetails={(extraContext) => {
                      setProductInput(activeRunbook.product);
                      setTopicInput(activeRunbook.topic);
                      setEnvInput(activeRunbook.environmentScope);
                      void handleGenerateRunbook(undefined, extraContext);
                    }}
                    onOpenQuickTemplate={() => setActiveTab('templates')}
                  />
                ) : (
                  <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-10 text-center space-y-3 bg-slate-50/40 dark:bg-slate-900/30">
                    <p className="text-base font-medium text-slate-900 dark:text-slate-100">
                      Ready to generate or look up a runbook
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
                      Enter a Product and Topic above (Knowledge Base entries are checked first), select a saved guide from the sidebar, or create one manually.
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const blank = createBlankRunbook(user?.uid || 'guest', '', '', 'all');
                          blank.summary = '';
                          setEditingRunbook({ runbook: blank, isNew: true });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Create Manual Runbook
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {activeTab === 'templates' && (
              <TemplatesStudio
                templates={templates}
                cannedComments={cannedComments}
                activeRunbook={activeRunbook}
                ownerId={user?.uid || 'guest'}
                onCreateTemplate={(tpl) => void handleCreateTemplate(tpl)}
                onUpdateTemplate={(tpl) => void handleUpdateTemplate(tpl)}
                onDeleteTemplate={(id) => void handleDeleteTemplate(id)}
                onCreateCannedComment={(c) => void handleCreateCannedComment(c)}
                onUpdateCannedComment={(c) => void handleUpdateCannedComment(c)}
                onDeleteCannedComment={(id) => void handleDeleteCannedComment(id)}
              />
            )}

            {activeTab === 'knowledge' && (
              <KnowledgeStudio
                knowledgeEntries={knowledgeEntries}
                ownerId={user?.uid || 'guest'}
                selectedProvider={selectedProvider}
                selectedModel={selectedModel}
                onCreateEntry={(entry) => void handleCreateKnowledge(entry)}
                onUpdateEntry={(entry) => void handleUpdateKnowledge(entry)}
                onDeleteEntry={(id) => void handleDeleteKnowledge(id)}
              />
            )}

            {activeTab === 'extensions' && <ExtensionsHub />}
          </div>
        </main>
      </div>

      {/* Settings Modal (BYOK API Keys & Model Selection) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        selectedProvider={selectedProvider}
        selectedModel={selectedModel}
        onSelectProvider={handleSelectProvider}
        onSelectModel={handleSelectModel}
        onSaveCustomKey={(prov, key, url, mod) => {
          setSelectedProvider(prov);
          if (mod) {
            setSelectedModel(mod);
            saveSelectedModelPref(prov, mod);
          }
          saveSessionByokConfig({
            provider: prov,
            apiKey: key,
            baseUrl: url,
            model: mod,
          });
          void fetchProviders().then((list) => {
            if (list.length > 0) setProviders(list);
          });
        }}
      />

      {/* Runbook CRUD Editor Modal */}
      {editingRunbook && (
        <RunbookEditorModal
          runbook={editingRunbook.runbook}
          isNew={editingRunbook.isNew}
          onClose={() => setEditingRunbook(null)}
          onSave={(saved) => {
            if (editingRunbook.isNew) {
              void persistNewRunbook(saved);
            } else {
              void persistUpdatedRunbook(saved);
            }
            setEditingRunbook(null);
          }}
        />
      )}

      {/* Slide-Over AI Troubleshooting & Log Diagnosis Drawer */}
      <AssistantDrawer
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        runbook={activeRunbook}
        messages={activeMessages}
        onAppendMessages={(newMsgs) =>
          setChatsByRunbook((prev) => ({
            ...prev,
            [chatScopeId]: [...(prev[chatScopeId] || []), ...newMsgs],
          }))
        }
        onClearHistory={() =>
          setChatsByRunbook((prev) => ({
            ...prev,
            [chatScopeId]: [],
          }))
        }
        providers={providers}
        selectedProvider={selectedProvider}
        selectedModel={selectedModel}
        onSelectProvider={handleSelectProvider}
        onSelectModel={handleSelectModel}
        knowledgeEntries={knowledgeEntries}
        prefilledPrompt={prefilledPrompt}
        onConsumePrefilledPrompt={() => setPrefilledPrompt('')}
      />
    </div>
  );
}
