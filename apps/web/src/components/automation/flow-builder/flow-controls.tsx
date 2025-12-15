'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { Save, Play, Pause, Eye, Loader2 } from 'lucide-react';
import type { AutomationStatus } from '../types';

interface FlowControlsProps {
  status: AutomationStatus;
  onSave: () => void;
  onPublish: () => void;
  onTest: () => void;
  onPause: () => void;
  isSaving?: boolean;
  isPublishing?: boolean;
  isPausing?: boolean;
}

export function FlowControls({
  status,
  onSave,
  onPublish,
  onTest,
  onPause,
  isSaving = false,
  isPublishing = false,
  isPausing = false,
}: FlowControlsProps) {
  return (
    <div className="flex items-center gap-2 border-b border-border bg-card p-4">
      <Button
        variant="outline"
        onClick={onSave}
        disabled={isSaving}
        className="gap-2"
      >
        {isSaving ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Save className="w-4 h-4" />
        )}
        Save Draft
      </Button>

      {status === 'DRAFT' ? (
        <Button
          onClick={onPublish}
          disabled={isPublishing}
          className="gap-2"
        >
          {isPublishing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Play className="w-4 h-4" />
          )}
          Publish
        </Button>
      ) : status === 'ACTIVE' ? (
        <Button
          variant="outline"
          onClick={onPause}
          disabled={isPausing}
          className="gap-2"
        >
          {isPausing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Pause className="w-4 h-4" />
          )}
          Pause
        </Button>
      ) : status === 'PAUSED' ? (
        <Button
          onClick={onPublish}
          disabled={isPublishing}
          className="gap-2"
        >
          {isPublishing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Play className="w-4 h-4" />
          )}
          Resume
        </Button>
      ) : null}

      <Button
        variant="ghost"
        onClick={onTest}
        className="gap-2"
      >
        <Eye className="w-4 h-4" />
        Test Flow
      </Button>
    </div>
  );
}


