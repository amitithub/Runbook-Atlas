export type EnvironmentScope = 'all' | 'linux' | 'windows' | 'mac';

export type ProviderId = 'gemini' | 'openrouter' | 'custom';

export type HelpLinkType = 'official-doc' | 'help-article' | 'official-video';

export interface HelpLink {
  title: string;
  url: string;
  sourceType: HelpLinkType;
  domain: string;
}

export interface RunbookFeature {
  name: string;
  description: string;
}

export interface RunbookDependency {
  name: string;
  role: string;
  required: boolean;
}

export interface RunbookLimitation {
  title: string;
  detail: string;
  severity: 'low' | 'medium' | 'high';
}

export interface RunbookCommand {
  id: string;
  title: string;
  syntax: string;
  example: string;
  explanation: string;
  os: EnvironmentScope;
}

export interface TroubleshootingItem {
  id: string;
  symptom: string;
  probableCause: string;
  steps: string[];
  verificationCommand?: string;
}

export interface LogDirectory {
  id: string;
  path: string;
  os: EnvironmentScope;
  purpose: string;
  keyFiles: string[];
}

export interface ConfidenceScore {
  overall: number;
  clarity: number;
  grounding: number;
  completeness: number;
  rationale: string;
}

export interface MindMapBranch {
  label: string;
  category: 'dependencies' | 'features' | 'commands' | 'troubleshooting' | 'logs' | 'limitations';
  children: string[];
}

export interface ExpectedBehaviorInfo {
  status: 'by-design' | 'known-issue' | 'expected' | 'na';
  summary: string;
}

export interface Runbook {
  id: string;
  ownerId: string;
  product: string;
  topic: string;
  environmentScope: EnvironmentScope;
  summary: string;
  dependencies: RunbookDependency[];
  features: RunbookFeature[];
  keyTakeaways: string[];
  limitations: RunbookLimitation[];
  expectedBehavior: ExpectedBehaviorInfo;
  commands: RunbookCommand[];
  troubleshooting: TroubleshootingItem[];
  logDirectories: LogDirectory[];
  helpLinks: HelpLink[];
  mindMapBranches: MindMapBranch[];
  mermaidDiagram: string;
  confidenceScore: ConfidenceScore;
  needsMoreDetails: boolean;
  clarifyingQuestions: string[];
  providerUsed: string;
  modelUsed: string;
  usedFallback: boolean;
  completedStepIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomerTemplate {
  id: string;
  ownerId: string;
  name: string;
  useCase?: string;
  channel: 'email' | 'chat';
  category: string;
  context?: string;
  subject?: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface CannedComment {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeEntry {
  id: string;
  ownerId: string;
  topicName: string;
  summary?: string;
  helpArticleUrl: string;
  commandsText: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: 'chat' | 'log-diagnosis';
  content: string;
  confidenceScore?: ConfidenceScore;
  needsMoreDetails?: boolean;
  clarifyingQuestions?: string[];
  providerUsed?: string;
  modelUsed?: string;
  usedFallback?: boolean;
  timestamp: string;
}

export interface ProviderStatus {
  id: ProviderId;
  label: string;
  configured: boolean;
  primaryModel: string;
  fallbackModel?: string;
  description: string;
}

export interface FeatureRegistryItem {
  id: string;
  name: string;
  category: string;
  summary: string;
}
