'use client';

import React from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { GitBranch } from 'lucide-react';

export function BranchNode({ data, selected }: NodeProps) {
  return (
    <div 
      className={`min-w-[200px] rounded-lg border border-border bg-card text-card-foreground shadow-lg transition-all ${selected ? 'ring-2 ring-primary border-primary' : 'hover:border-primary/50'}`}
    >
      <Handle type="target" position={Position.Top} className="w-3 h-3 bg-emerald-500 border-2 border-card" />
      <div className="p-3">
        <div className="flex items-start gap-3">
          <div className="p-1.5 rounded bg-emerald-500/10">
            <GitBranch className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm">{data.label || 'Condition'}</div>
            {data.description && (
              <div className="text-xs text-muted-foreground mt-0.5">{data.description}</div>
            )}
          </div>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        id="true"
        className="w-3 h-3 bg-emerald-500 border-2 border-card"
        style={{ left: '25%' }}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="false"
        className="w-3 h-3 bg-red-500 border-2 border-card"
        style={{ left: '75%' }}
      />
    </div>
  );
}

