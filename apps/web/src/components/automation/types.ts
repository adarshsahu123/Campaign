// Automation Types and Interfaces

export enum AutomationTrigger {
  CONTACT_CREATED = 'CONTACT_CREATED',
  CONTACT_UPDATED = 'CONTACT_UPDATED',
  TAG_ADDED = 'TAG_ADDED',
  TAG_REMOVED = 'TAG_REMOVED',
  FORM_SUBMITTED = 'FORM_SUBMITTED',
  DATE_MATCH = 'DATE_MATCH',
  CAMPAIGN_OPENED = 'CAMPAIGN_OPENED',
  CAMPAIGN_CLICKED = 'CAMPAIGN_CLICKED',
  WA_REPLIED = 'WA_REPLIED',
  WEBHOOK = 'WEBHOOK',
  MANUAL = 'MANUAL',
}

export enum AutomationStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  ARCHIVED = 'ARCHIVED',
}

export enum NodeType {
  TRIGGER = 'trigger',
  ACTION = 'action',
  DELAY = 'delay',
  BRANCH = 'branch',
  CONDITION = 'condition',
}

export enum ActionType {
  SEND_EMAIL = 'SEND_EMAIL',
  SEND_SMS = 'SEND_SMS',
  SEND_WHATSAPP = 'SEND_WHATSAPP',
  ADD_TAG = 'ADD_TAG',
  REMOVE_TAG = 'REMOVE_TAG',
  UPDATE_FIELD = 'UPDATE_FIELD',
  CALL_WEBHOOK = 'CALL_WEBHOOK',
  ASSIGN_TO_AGENT = 'ASSIGN_TO_AGENT',
}

export interface FlowNode {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  data: {
    label: string;
    config?: Record<string, any>;
    [key: string]: any;
  };
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  type?: string;
  data?: Record<string, any>;
}

export interface FlowGraph {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export interface Automation {
  id: string;
  workspaceId: string;
  name: string;
  description?: string;
  graph: FlowGraph;
  triggerType: AutomationTrigger;
  triggerConfig?: Record<string, any>;
  status: AutomationStatus;
  version: number;
  totalRuns: number;
  activeRuns: number;
  completedRuns: number;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface AutomationRun {
  id: string;
  automationId: string;
  contactId: string;
  currentNodeId?: string;
  status: 'RUNNING' | 'WAITING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  context?: Record<string, any>;
  errorMessage?: string;
  errorNodeId?: string;
  startedAt: string;
  completedAt?: string;
  pausedUntil?: string;
}







