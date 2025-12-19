import type { FlowNode } from './types';
import { ActionType, NodeType } from './types';

export type NodeValidationIssue = {
  nodeId: string;
  nodeLabel?: string;
  message: string;
};

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

export function validateActionConfig(configInput: unknown): string[] {
  const config = (configInput || {}) as Record<string, any>;
  const actionType = config.actionType as ActionType | undefined;

  if (!actionType) return ['Select an action type'];

  switch (actionType) {
    case ActionType.SEND_EMAIL: {
      // Subject can fallback on backend, but body must exist.
      if (!isNonEmptyString(config.content) && !isNonEmptyString(config.templateId)) {
        return ['Email body is required (choose a template or add HTML)'];
      }
      return [];
    }
    case ActionType.SEND_SMS: {
      if (!isNonEmptyString(config.content) && !isNonEmptyString(config.templateId)) {
        return ['SMS body is required (choose a template or add text)'];
      }
      return [];
    }
    case ActionType.SEND_WHATSAPP: {
      // WhatsApp is typically template-first; allow content as fallback for now.
      if (!isNonEmptyString(config.templateId) && !isNonEmptyString(config.templateName) && !config.content) {
        return ['WhatsApp template is required (select an approved template)'];
      }
      return [];
    }
    case ActionType.ADD_TAG:
    case ActionType.REMOVE_TAG: {
      if (!isNonEmptyString(config.tagName)) return ['Tag name is required'];
      return [];
    }
    case ActionType.UPDATE_FIELD: {
      if (!isNonEmptyString(config.field)) return ['Field name is required'];
      return [];
    }
    case ActionType.CALL_WEBHOOK: {
      if (!isNonEmptyString(config.webhookUrl)) return ['Webhook URL is required'];
      return [];
    }
    case ActionType.ASSIGN_TO_AGENT: {
      return [];
    }
    default:
      return [];
  }
}

export function validateActionNode(node: FlowNode): string[] {
  return validateActionConfig(node.data?.config);
}

export function validateAutomationGraph(nodes: FlowNode[]): NodeValidationIssue[] {
  const issues: NodeValidationIssue[] = [];

  for (const node of nodes) {
    if (node.type !== NodeType.ACTION) continue;
    const errors = validateActionNode(node);
    for (const message of errors) {
      issues.push({
        nodeId: node.id,
        nodeLabel: node.data?.label,
        message,
      });
    }
  }

  return issues;
}


