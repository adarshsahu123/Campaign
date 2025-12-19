'use client';

import React from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { UserPlus } from 'lucide-react';

export function TriggerNode({ data, selected }: NodeProps) {
  return (
    <div 
      className={`min-w-[200px] rounded-lg border border-border bg-card text-card-foreground shadow-lg transition-all ${selected ? 'ring-2 ring-primary border-primary' : 'hover:border-primary/50'}`}
    >
      <div className="p-3">
        <div className="flex items-start gap-3">
          <div className="p-1.5 rounded bg-purple-500/10">
            <UserPlus className="w-4 h-4 text-purple-500" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm">{data.label || 'Trigger'}</div>
            {data.description && (
              <div className="text-xs text-muted-foreground mt-0.5">{data.description}</div>
            )}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="w-3 h-3 bg-purple-500 border-2 border-card" />
    </div>
  );
}

