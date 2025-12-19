'use client';

import React from 'react';
import type { NodeProps } from 'reactflow';
import { Handle, Position } from 'reactflow';
import { AlertTriangle, Mail, MessageCircle, MessageSquare, Tag } from 'lucide-react';
import type { ActionType } from '../../types';
import { validateActionConfig } from '../../validation';

const actionIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  SEND_EMAIL: Mail,
  SEND_SMS: MessageSquare,
  SEND_WHATSAPP: MessageCircle,
  ADD_TAG: Tag,
  REMOVE_TAG: Tag,
  UPDATE_FIELD: Tag,
  CALL_WEBHOOK: Tag,
  ASSIGN_TO_AGENT: Tag,
};

export function ActionNode({ data, selected }: NodeProps) {
  const actionType = data?.config?.actionType as ActionType | undefined;
  const Icon = (actionType && actionIcons[actionType]) || Mail;
  const errors = validateActionConfig(data?.config);
  const hasErrors = errors.length > 0;

  return (
    <div
      className={`min-w-[200px] rounded-lg border bg-card text-card-foreground shadow-lg transition-all ${
        hasErrors ? 'border-destructive/60' : 'border-border'
      } ${selected ? 'ring-2 ring-primary border-primary' : 'hover:border-primary/50'}`}
    >
      <Handle type="target" position={Position.Top} className="w-3 h-3 bg-blue-500 border-2 border-card" />
      <div className="p-3">
        <div className="flex items-start gap-3">
          <div className="p-1.5 rounded bg-blue-500/10">
            <Icon className="w-4 h-4 text-blue-500" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm flex items-center gap-2">
              <span className="truncate">{data?.label || 'Action'}</span>
              {hasErrors && (
                <span className="inline-flex items-center gap-1 text-xs text-destructive">
                  <AlertTriangle className="w-3 h-3" />
                  Incomplete
                </span>
              )}
            </div>
            {data?.description && (
              <div className="text-xs text-muted-foreground mt-0.5">{data.description}</div>
            )}
            {hasErrors && (
              <div className="text-xs text-destructive/90 mt-1 line-clamp-2">
                {errors[0]}
              </div>
            )}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="w-3 h-3 bg-blue-500 border-2 border-card" />
    </div>
  );
}

