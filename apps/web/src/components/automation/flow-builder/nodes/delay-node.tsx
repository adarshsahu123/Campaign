'use client';

import React from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Clock } from 'lucide-react';

export function DelayNode({ data, selected }: NodeProps) {
  const durationValue = data.config?.durationValue || 1;
  const durationUnit = data.config?.durationUnit || 'days';
  const duration = `${durationValue} ${durationUnit}`;

  return (
    <div 
      className={`min-w-[200px] rounded-lg border border-border bg-card text-card-foreground shadow-lg transition-all ${selected ? 'ring-2 ring-primary border-primary' : 'hover:border-primary/50'}`}
    >
      <Handle type="target" position={Position.Top} className="w-3 h-3 bg-amber-500 border-2 border-card" />
      <div className="p-3">
        <div className="flex items-start gap-3">
          <div className="p-1.5 rounded bg-amber-500/10">
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-sm">{data.label || 'Wait'}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{duration}</div>
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Bottom} className="w-3 h-3 bg-amber-500 border-2 border-card" />
    </div>
  );
}

