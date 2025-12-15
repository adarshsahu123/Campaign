'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Plus, Play, Pause, MoreVertical, Copy, Trash2, Edit, BarChart3 } from 'lucide-react';
import type { Automation } from './types';
import { AutomationStatus } from './types';

interface AutomationListProps {
  automations: Automation[];
  onCreate: () => void;
  onEdit: (id: string) => void;
  onView?: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleStatus: (id: string, status: AutomationStatus) => void;
}

export function AutomationList({
  automations,
  onCreate,
  onEdit,
  onView,
  onDuplicate,
  onDelete,
  onToggleStatus,
}: AutomationListProps) {
  const getStatusBadge = (status: AutomationStatus) => {
    const variants: Record<AutomationStatus, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      DRAFT: { variant: 'outline', label: 'Draft' },
      ACTIVE: { variant: 'default', label: 'Active' },
      PAUSED: { variant: 'secondary', label: 'Paused' },
      ARCHIVED: { variant: 'secondary', label: 'Archived' },
    };
    const config = variants[status];
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Automations</h2>
          <p className="text-muted-foreground">Create and manage your marketing automation workflows</p>
        </div>
        <Button onClick={onCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          Create Automation
        </Button>
      </div>

      {automations.length === 0 ? (
        <Card>
          <CardContent className="pt-12 pb-12 text-center">
            <div className="space-y-4">
              <p className="text-muted-foreground">No automations yet. Create your first automation to get started.</p>
              <Button onClick={onCreate} className="gap-2">
                <Plus className="w-4 h-4" />
                Create Your First Automation
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {automations.map((automation) => (
            <Card 
              key={automation.id} 
              className="hover:shadow-lg transition-all duration-200 border-l-4 border-l-transparent hover:border-l-primary flex flex-col h-full cursor-pointer"
              onClick={() => onView && onView(automation.id)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <CardTitle className="text-lg font-semibold truncate">{automation.name}</CardTitle>
                      {getStatusBadge(automation.status)}
                    </div>
                    <div className="mt-1 min-h-[2.5rem]">
                      {automation.description ? (
                        <CardDescription className="line-clamp-2 text-sm">
                          {automation.description}
                        </CardDescription>
                      ) : (
                        <div className="text-sm text-muted-foreground/50 italic">No description</div>
                      )}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 shrink-0">
                        <MoreVertical className="h-4 w-4" />
                        <span className="sr-only">Open menu</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {onView && (
                        <>
                          <DropdownMenuItem onClick={() => onView(automation.id)}>
                            <BarChart3 className="mr-2 h-4 w-4" />
                            View Analytics
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                        </>
                      )}
                      <DropdownMenuItem onClick={() => onEdit(automation.id)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => onDuplicate(automation.id)}>
                        <Copy className="mr-2 h-4 w-4" />
                        Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.preventDefault();
                          onDelete(automation.id);
                        }}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col pt-0">
                {/* Stats - Only show if there are runs or make it more informative */}
                <div className="mb-4">
                  {(automation.totalRuns > 0 || automation.activeRuns > 0) ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg border bg-muted/50 p-3">
                        <div className="text-xs text-muted-foreground mb-1">Total Runs</div>
                        <div className="text-lg font-semibold">{automation.totalRuns}</div>
                      </div>
                      <div className="rounded-lg border bg-muted/50 p-3">
                        <div className="text-xs text-muted-foreground mb-1">Active Runs</div>
                        <div className="text-lg font-semibold">{automation.activeRuns}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed bg-muted/30 p-3 text-center">
                      <div className="text-xs text-muted-foreground">No runs yet</div>
                    </div>
                  )}
                </div>
                
                {/* Spacer to push footer down */}
                <div className="flex-1" />
                
                {/* Action Buttons Footer - Always at bottom */}
                <div className="flex items-center gap-2 pt-4 border-t border-border/50 mt-auto" onClick={(e) => e.stopPropagation()}>
                    {onView && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 gap-2 h-9"
                        onClick={() => onView(automation.id)}
                      >
                        <BarChart3 className="w-4 h-4" />
                        <span>Analytics</span>
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 gap-2 h-9"
                      onClick={() => onEdit(automation.id)}
                    >
                      <Edit className="w-4 h-4" />
                      <span>Edit</span>
                    </Button>
                    {automation.status === 'ACTIVE' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 h-9 px-4"
                        onClick={() => onToggleStatus(automation.id, AutomationStatus.PAUSED)}
                        title="Pause automation"
                      >
                        <Pause className="w-4 h-4" />
                        <span>Pause</span>
                      </Button>
                    ) : automation.status === 'PAUSED' ? (
                      <Button
                        variant="default"
                        size="sm"
                        className="gap-1.5 h-9 px-4"
                        onClick={() => onToggleStatus(automation.id, AutomationStatus.ACTIVE)}
                        title="Resume automation"
                      >
                        <Play className="w-4 h-4" />
                        <span>Resume</span>
                      </Button>
                    ) : automation.status === 'DRAFT' ? (
                      <Button
                        variant="default"
                        size="sm"
                        className="gap-1.5 h-9 px-4"
                        onClick={() => onToggleStatus(automation.id, AutomationStatus.ACTIVE)}
                        title="Publish automation"
                      >
                        <Play className="w-4 h-4" />
                        <span>Publish</span>
                      </Button>
                    ) : null}
                  </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}


