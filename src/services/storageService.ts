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
import type { ChatMessage, CustomerTemplate, Runbook } from '../types';
import { buildMindMapFromRunbook, normalizeConfidenceScore, sanitizeMermaidCode } from '../utils/runbookUtils';

const LS_RUNBOOKS_KEY = 'runbook_atlas_runbooks_v1';
const LS_TEMPLATES_KEY = 'runbook_atlas_templates_v1';
const LS_CHATS_KEY = 'runbook_atlas_chats_v1';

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
    channel: template.channel === 'chat' ? 'chat' : 'email',
    category: template.category.trim().slice(0, 80) || 'General',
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
      const items: CustomerTemplate[] = snapshot.docs.map((d) => {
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

export async function createCloudTemplate(userId: string, template: CustomerTemplate): Promise<void> {
  const safeId = template.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `users/${userId}/templates/${safeId}`;
  try {
    const payload = clampTemplateForFirestore(template, userId, true);
    await setDoc(doc(db, 'users', userId, 'templates', safeId), payload);
  } catch (error) {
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
