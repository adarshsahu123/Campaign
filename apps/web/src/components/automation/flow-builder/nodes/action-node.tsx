'use client';

import React from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Mail, MessageSquare, MessageCircle, Tag } from 'lucide-react';
import type { ActionType } from '../../types';

const actionIcons: Record<ActionType, React.ComponentType<{ className?: string }>> = {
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
  const actionType = data.config?.actionType as ActionType | undefined;
  const Icon = actionType ? actionIcons[actionType] || Mail : Mail;

  return (
    <div 
      className={`min-w-[200px] rounded-lg border border-border bg-card text-card-foreground shadow-lg transition-all ${selected ? 'ring-2 ring-primary border-primary' : 'hover:border-primary/50'}`}
    >
      <Handle type="target" position={Position.Top} className="w-3 h-3 bg-blue-500 border-2 border-card" />
      <div className="p-3">
        <div className="flex items-start gap-3">
          <div className="p-1.5 rounded bg-blue-500/10">
            <Icon className="w-4 h-4 text-blue-500" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm">{data.label || 'Action'}</div>
            {data.description && (
              <div className="text-xs text-muted-foreground mt-0.5">{data.description}</div>
            )}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="w-3 h-3 bg-blue-500 border-2 border-card" />
    </div>
  );
}

