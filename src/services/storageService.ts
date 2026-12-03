import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { SEED_RUNBOOKS, SEED_TEMPLATES } from '../data/seedData';
import type { CannedComment, ChatMessage, CustomerTemplate, KnowledgeEntry, Runbook } from '../types';
import { buildMindMapFromRunbook, normalizeConfidenceScore, sanitizeMermaidCode } from '../utils/runbookUtils';

const LS_RUNBOOKS_KEY = 'runbook_atlas_runbooks_v1';
const LS_TEMPLATES_KEY = 'runbook_atlas_templates_v1';
const LS_CHATS_KEY = 'runbook_atlas_chats_v1';
const LS_CANNED_COMMENTS_KEY = 'runbook_atlas_canned_comments_v1';
const CANNED_CATEGORY_PREFIX = '__canned__:';
const KB_SUMMARY_MARKER = '__KB_SUMMARY__:\n';
const KB_COMMANDS_MARKER = '\n__KB_COMMANDS__:\n';

function isPermissionDeniedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: string })?.code;
  return code === 'permission-denied' || /Missing or insufficient permissions|permission-denied/i.test(msg);
}

function encodeKnowledgeCommandsWithSummary(summary: string, commandsText: string): string {
  const s = summary.trim();
  const c = commandsText.trim();
  if (!s) return c;
  return `${KB_SUMMARY_MARKER}${s}${KB_COMMANDS_MARKER}${c}`.slice(0, 5000);
}

function decodeKnowledgeFields(data: Record<string, unknown>): { summary: string; commandsText: string } {
  const rawSummary = typeof data.summary === 'string' ? data.summary : '';
  const rawCommands = typeof data.commandsText === 'string' ? data.commandsText : '';
  if (!rawSummary && rawCommands.startsWith(KB_SUMMARY_MARKER)) {
    const rest = rawCommands.slice(KB_SUMMARY_MARKER.length);
    const idx = rest.indexOf(KB_COMMANDS_MARKER);
    if (idx !== -1) {
      return {
        summary: rest.slice(0, idx),
        commandsText: rest.slice(idx + KB_COMMANDS_MARKER.length),
      };
    }
    return { summary: rest, commandsText: '' };
  }
  return { summary: rawSummary, commandsText: rawCommands };
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function clampRunbookForFirestore(runbook: Runbook, userId: string, isCreate: boolean) {
  const safeId = runbook.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const payload = {
    id: safeId,
    ownerId: userId,
    product: runbook.product.trim().slice(0, 100) || 'Product',
    topic: runbook.topic.trim().slice(0, 180) || 'Topic',
    environmentScope: runbook.environmentScope,
    summary: runbook.summary.trim().slice(0, 2000) || 'Summary',
    dependencies: runbook.dependencies.slice(0, 15),
    features: runbook.features.slice(0, 15),
    keyTakeaways: runbook.keyTakeaways.slice(0, 15),
    limitations: runbook.limitations.slice(0, 15),
    commands: runbook.commands.slice(0, 20),
    troubleshooting: runbook.troubleshooting.slice(0, 15),
    logDirectories: runbook.logDirectories.slice(0, 15),
    helpLinks: runbook.helpLinks.slice(0, 15),
    mindMapBranches: buildMindMapFromRunbook(runbook).slice(0, 10),
    mermaidDiagram: sanitizeMermaidCode(runbook.mermaidDiagram, runbook.product, runbook.topic).slice(0, 4000),
    confidenceScore: normalizeConfidenceScore(runbook.confidenceScore, runbook.needsMoreDetails),
    needsMoreDetails: Boolean(runbook.needsMoreDetails),
    clarifyingQuestions: runbook.clarifyingQuestions.slice(0, 8),
    providerUsed: (runbook.providerUsed || 'manual').slice(0, 40),
    modelUsed: (runbook.modelUsed || 'manual-entry').slice(0, 120),
    usedFallback: Boolean(runbook.usedFallback),
    completedStepIds: runbook.completedStepIds.slice(0, 100),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    return {
      ...payload,
      createdAt: serverTimestamp(),
    };
  }
  return payload;
}

function clampTemplateForFirestore(template: CustomerTemplate, userId: string, isCreate: boolean) {
  const safeId = template.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const base = {
    id: safeId,
    ownerId: userId,
    name: template.name.trim().slice(0, 120) || 'Untitled Template',
    useCase: (template.useCase || '').trim().slice(0, 160),
    channel: template.channel === 'chat' ? 'chat' : 'email',
    category: template.category.trim().slice(0, 80) || 'General',
    context: (template.context || '').trim().slice(0, 1000),
    subject: (template.subject || '').trim().slice(0, 200),
    body: template.body.trim().slice(0, 4000) || 'Hello {{customer_name}},',
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    return { ...base, createdAt: serverTimestamp() };
  }
  return base;
}

// --- Local Storage Guest Helpers ---

export function loadLocalRunbooks(): Runbook[] {
  try {
    const raw = localStorage.getItem(LS_RUNBOOKS_KEY);
    if (!raw) return SEED_RUNBOOKS;
    const parsed = JSON.parse(raw) as Runbook[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_RUNBOOKS;
  } catch {
    return SEED_RUNBOOKS;
  }
}

export function saveLocalRunbooks(runbooks: Runbook[]): void {
  try {
    localStorage.setItem(LS_RUNBOOKS_KEY, JSON.stringify(runbooks));
  } catch {
    // Ignore quota errors in restricted private browsing
  }
}

export function loadLocalTemplates(): CustomerTemplate[] {
  try {
    const raw = localStorage.getItem(LS_TEMPLATES_KEY);
    if (!raw) return SEED_TEMPLATES;
    const parsed = JSON.parse(raw) as CustomerTemplate[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_TEMPLATES;
  } catch {
    return SEED_TEMPLATES;
  }
}

export function saveLocalTemplates(templates: CustomerTemplate[]): void {
  try {
    localStorage.setItem(LS_TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // Ignore storage errors
  }
}

export function loadLocalChats(): Record<string, ChatMessage[]> {
  try {
    const raw = localStorage.getItem(LS_CHATS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, ChatMessage[]>;
  } catch {
    return {};
  }
}

export function saveLocalChats(chats: Record<string, ChatMessage[]>): void {
  try {
    localStorage.setItem(LS_CHATS_KEY, JSON.stringify(chats));
  } catch {
    // Ignore storage errors
  }
}

// --- Cloud Firestore Real-Time Sync (F-11) ---

export function subscribeUserRunbooks(
  userId: string,
  onData: (runbooks: Runbook[]) => void,
  onError?: (err: Error) => void
) {
  const path = `users/${userId}/runbooks`;
  const q = query(collection(db, path), where('ownerId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Runbook[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          ...(data as Omit<Runbook, 'createdAt' | 'updatedAt'>),
          id: d.id,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createCloudRunbook(userId: string, runbook: Runbook): Promise<void> {
  const safeId = runbook.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/runbooks/${safeId}`;
  try {
    const payload = clampRunbookForFirestore(runbook, userId, true);
    await setDoc(doc(db, 'users', userId, 'runbooks', safeId), payload);
  } catch (error) {
    if (isPermissionDeniedError(error) && runbook.environmentScope === 'mac') {
      try {
        const compat = clampRunbookForFirestore({ ...runbook, environmentScope: 'all' }, userId, true);
        await setDoc(doc(db, 'users', userId, 'runbooks', safeId), compat);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudRunbook(userId: string, runbook: Runbook): Promise<void> {
  const safeId = runbook.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/runbooks/${safeId}`;
  try {
    const full = clampRunbookForFirestore(runbook, userId, false);
    const { id: _id, ownerId: _ownerId, providerUsed: _p, modelUsed: _m, usedFallback: _f, ...editable } = full;
    await updateDoc(doc(db, 'users', userId, 'runbooks', safeId), editable);
  } catch (error) {
    if (isPermissionDeniedError(error) && runbook.environmentScope === 'mac') {
      try {
        const compat = clampRunbookForFirestore({ ...runbook, environmentScope: 'all' }, userId, false);
        const { id: _id, ownerId: _ownerId, providerUsed: _p, modelUsed: _m, usedFallback: _f, ...editable } = compat;
        await updateDoc(doc(db, 'users', userId, 'runbooks', safeId), editable);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudRunbookChecklist(
  userId: string,
  runbookId: string,
  completedStepIds: string[]
): Promise<void> {
  const safeId = runbookId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/runbooks/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'runbooks', safeId), {
      completedStepIds: completedStepIds.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudRunbook(userId: string, runbookId: string): Promise<void> {
  const safeId = runbookId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/runbooks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'runbooks', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserTemplates(
  userId: string,
  onData: (templates: CustomerTemplate[]) => void,
  onError?: (err: Error) => void
) {
  const path = `users/${userId}/templates`;
  const q = query(collection(db, path), where('ownerId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CustomerTemplate[] = snapshot.docs
        .filter((d) => !String(d.data().category || '').startsWith(CANNED_CATEGORY_PREFIX))
        .map((d) => {
          const data = d.data();
          return {
            ...(data as Omit<CustomerTemplate, 'createdAt' | 'updatedAt'>),
            id: d.id,
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function clampBaseTemplateForFirestore(template: CustomerTemplate, userId: string, isCreate: boolean) {
  const safeId = template.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const category = (template.useCase || template.category || 'General').trim().slice(0, 80) || 'General';
  const base = {
    id: safeId,
    ownerId: userId,
    name: template.name.trim().slice(0, 120) || 'Untitled Template',
    channel: template.channel === 'chat' ? 'chat' : 'email',
    category,
    subject: (template.subject || '').trim().slice(0, 200),
    body: template.body.trim().slice(0, 4000) || 'Hello {{customer_name}},',
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

export async function createCloudTemplate(userId: string, template: CustomerTemplate): Promise<void> {
  const safeId = template.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/templates/${safeId}`;
  try {
    const payload = clampTemplateForFirestore(template, userId, true);
    await setDoc(doc(db, 'users', userId, 'templates', safeId), payload);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        const compat = clampBaseTemplateForFirestore(template, userId, true);
        await setDoc(doc(db, 'users', userId, 'templates', safeId), compat);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudTemplate(userId: string, template: CustomerTemplate): Promise<void> {
  const safeId = template.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/templates/${safeId}`;
  try {
    const full = clampTemplateForFirestore(template, userId, false);
    const { id: _id, ownerId: _ownerId, ...editable } = full;
    await updateDoc(doc(db, 'users', userId, 'templates', safeId), editable);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        const compat = clampBaseTemplateForFirestore(template, userId, false);
        const { id: _id, ownerId: _ownerId, ...editable } = compat;
        await updateDoc(doc(db, 'users', userId, 'templates', safeId), editable);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudTemplate(userId: string, templateId: string): Promise<void> {
  const safeId = templateId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/templates/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'templates', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Knowledge Base Storage & Sync ---

export const SEED_KNOWLEDGE: KnowledgeEntry[] = [
  {
    id: 'kn_1',
    ownerId: 'guest',
    topicName: 'Tableau Next Workspace Permissions',
    summary:
      'Workspace permissions in Tableau Next require both the Tableau Next User/Creator permission set and underlying Data Space DMO read permissions in Data 360.',
    helpArticleUrl: 'https://help.tableau.com/',
    commandsText: 'sf org login web --alias prod\nsf data query --query "SELECT Assignee.Username FROM PermissionSetAssignment"',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'kn_2',
    ownerId: 'guest',
    topicName: 'Salesforce Flow Governor Limits Triage',
    summary:
      'Record-triggered flows share transaction limits (100 SOQL, 150 DML, 2,000 elements). Keep Data elements outside Loops and prefer Before-Save Fast Field Updates.',
    helpArticleUrl: 'https://help.salesforce.com/s/',
    commandsText: 'sf apex run --file scripts/apex/checkLimits.apex --target-org prod\nsf data query --query "SELECT Id, NumberOfErrors FROM FlowExecutionErrorEvent"',
    createdAt: '2026-12-01T10:30:00.000Z',
    updatedAt: '2026-12-01T10:30:00.000Z',
  },
];

const LS_KNOWLEDGE_KEY = 'runbook_atlas_knowledge_v1';

export function loadLocalKnowledge(): KnowledgeEntry[] {
  try {
    const raw = localStorage.getItem(LS_KNOWLEDGE_KEY);
    if (!raw) return SEED_KNOWLEDGE;
    const parsed = JSON.parse(raw) as KnowledgeEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_KNOWLEDGE;
  } catch {
    return SEED_KNOWLEDGE;
  }
}

export function saveLocalKnowledge(entries: KnowledgeEntry[]): void {
  try {
    localStorage.setItem(LS_KNOWLEDGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore private mode
  }
}

function clampKnowledgeForFirestore(entry: KnowledgeEntry, userId: string, isCreate: boolean) {
  const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const base = {
    id: safeId,
    ownerId: userId,
    topicName: entry.topicName.trim().slice(0, 140) || 'Topic',
    summary: (entry.summary || '').trim().slice(0, 2000),
    helpArticleUrl: entry.helpArticleUrl.trim().slice(0, 400) || '',
    commandsText: entry.commandsText.trim().slice(0, 5000) || '',
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    return { ...base, createdAt: serverTimestamp() };
  }
  return base;
}

export function subscribeUserKnowledge(
  userId: string,
  onData: (entries: KnowledgeEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${userId}/knowledge`;
  const q = query(collection(db, path), where('ownerId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: KnowledgeEntry[] = snapshot.docs.map((d) => {
        const data = d.data();
        const decoded = decodeKnowledgeFields(data);
        return {
          id: d.id,
          ownerId: userId,
          topicName: String(data.topicName || ''),
          summary: decoded.summary,
          helpArticleUrl: String(data.helpArticleUrl || ''),
          commandsText: decoded.commandsText,
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function clampBaseKnowledgeForFirestore(entry: KnowledgeEntry, userId: string, isCreate: boolean) {
  const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const base = {
    id: safeId,
    ownerId: userId,
    topicName: entry.topicName.trim().slice(0, 140) || 'Topic',
    helpArticleUrl: entry.helpArticleUrl.trim().slice(0, 400) || '',
    commandsText: encodeKnowledgeCommandsWithSummary(entry.summary || '', entry.commandsText || ''),
    updatedAt: serverTimestamp(),
  };
  return isCreate ? { ...base, createdAt: serverTimestamp() } : base;
}

export async function createCloudKnowledge(userId: string, entry: KnowledgeEntry): Promise<void> {
  const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/knowledge/${safeId}`;
  try {
    const payload = clampKnowledgeForFirestore(entry, userId, true);
    await setDoc(doc(db, 'users', userId, 'knowledge', safeId), payload);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        const compat = clampBaseKnowledgeForFirestore(entry, userId, true);
        await setDoc(doc(db, 'users', userId, 'knowledge', safeId), compat);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudKnowledge(userId: string, entry: KnowledgeEntry): Promise<void> {
  const safeId = entry.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/knowledge/${safeId}`;
  try {
    const full = clampKnowledgeForFirestore(entry, userId, false);
    const { id: _id, ownerId: _ownerId, ...editable } = full;
    await updateDoc(doc(db, 'users', userId, 'knowledge', safeId), editable);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        const compat = clampBaseKnowledgeForFirestore(entry, userId, false);
        const { id: _id, ownerId: _ownerId, ...editable } = compat;
        await updateDoc(doc(db, 'users', userId, 'knowledge', safeId), editable);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudKnowledge(userId: string, entryId: string): Promise<void> {
  const safeId = entryId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/knowledge/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'knowledge', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Canned Comments Storage & Sync ---

export const SEED_CANNED_COMMENTS: CannedComment[] = [
  {
    id: 'cc_1',
    ownerId: 'guest',
    title: 'Acknowledge & Request Logs',
    category: 'Initial Triage',
    body: 'Thanks for sharing the details. Could you please attach the relevant error snippet and exact UTC timestamp so we can confirm the root cause?',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'cc_2',
    ownerId: 'guest',
    title: 'Confirm Permission Fix Applied',
    category: 'Access & Permissions',
    body: 'Please verify the updated Permission Set and Data Space read access, then refresh your workspace and let us know if the issue persists.',
    createdAt: '2026-12-01T10:15:00.000Z',
    updatedAt: '2026-12-01T10:15:00.000Z',
  },
];

export function loadLocalCannedComments(): CannedComment[] {
  try {
    const raw = localStorage.getItem(LS_CANNED_COMMENTS_KEY);
    if (!raw) return SEED_CANNED_COMMENTS;
    const parsed = JSON.parse(raw) as CannedComment[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_CANNED_COMMENTS;
  } catch {
    return SEED_CANNED_COMMENTS;
  }
}

export function saveLocalCannedComments(comments: CannedComment[]): void {
  try {
    localStorage.setItem(LS_CANNED_COMMENTS_KEY, JSON.stringify(comments));
  } catch {
    // Ignore storage restrictions
  }
}

function clampCannedCommentAsTemplate(comment: CannedComment, userId: string, isCreate: boolean) {
  const safeId = comment.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const cleanCategory = comment.category.trim().slice(0, 65) || 'General';
  const base = {
    id: safeId,
    ownerId: userId,
    name: comment.title.trim().slice(0, 120) || 'Canned Comment',
    channel: 'chat',
    category: `${CANNED_CATEGORY_PREFIX}${cleanCategory}`,
    subject: '',
    body: comment.body.trim().slice(0, 2000) || 'Comment',
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    return { ...base, createdAt: serverTimestamp() };
  }
  return base;
}

export function subscribeUserCannedComments(
  userId: string,
  onData: (comments: CannedComment[]) => void,
  onError?: (err: Error) => void
): () => void {
  // Stored under the permitted /users/{userId}/templates collection with CANNED_CATEGORY_PREFIX
  const path = `users/${userId}/templates`;
  const q = query(collection(db, path), where('ownerId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CannedComment[] = snapshot.docs
        .filter((d) => String(d.data().category || '').startsWith(CANNED_CATEGORY_PREFIX))
        .map((d) => {
          const data = d.data();
          const rawCategory = String(data.category || '');
          return {
            id: d.id,
            ownerId: userId,
            title: String(data.name || ''),
            category: rawCategory.slice(CANNED_CATEGORY_PREFIX.length) || 'General',
            body: String(data.body || ''),
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createCloudCannedComment(userId: string, comment: CannedComment): Promise<void> {
  const safeId = comment.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/templates/${safeId}`;
  try {
    const payload = clampCannedCommentAsTemplate(comment, userId, true);
    await setDoc(doc(db, 'users', userId, 'templates', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudCannedComment(userId: string, comment: CannedComment): Promise<void> {
  const safeId = comment.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/templates/${safeId}`;
  try {
    const full = clampCannedCommentAsTemplate(comment, userId, false);
    const { id: _id, ownerId: _ownerId, ...editable } = full;
    await updateDoc(doc(db, 'users', userId, 'templates', safeId), editable);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudCannedComment(userId: string, commentId: string): Promise<void> {
  const safeId = commentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/templates/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'templates', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
