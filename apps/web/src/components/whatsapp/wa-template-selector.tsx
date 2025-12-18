'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Search, CheckCircle2, Clock, XCircle, RefreshCw, Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { WATemplate, WATemplatesResponse, WATemplateSyncResponse } from '@/types/api';
import { CreateWATemplateDialog } from './create-wa-template-dialog';

const statusColors: Record<string, string> = {
  'APPROVED': 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  'PENDING': 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
  'REJECTED': 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
};

const statusIcons: Record<string, any> = {
  'APPROVED': CheckCircle2,
  'PENDING': Clock,
  'REJECTED': XCircle,
};

interface WATemplateSelectorProps {
  selectedTemplate?: WATemplate | null;
  onSelectTemplate: (template: WATemplate) => void;
  onVariablesChange?: (variables: Record<string, string>) => void;
  /**
   * Compact mode for embedding in other UIs (like Automation action config).
   * Hides create button + status tabs and shows only a refresh icon.
   */
  compact?: boolean;
}

export function WATemplateSelector({ selectedTemplate, onSelectTemplate, onVariablesChange, compact = false }: WATemplateSelectorProps) {
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'APPROVED' | 'PENDING' | 'REJECTED' | 'All'>(compact ? 'APPROVED' : 'APPROVED');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [templateVariables, setTemplateVariables] = useState<Record<string, string>>({});

  // Fetch WhatsApp templates
  const { data: waTemplatesData, isLoading } = useQuery<WATemplatesResponse>({
    queryKey: ['wa-templates', workspace?.id, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        ...(statusFilter !== 'All' && { status: statusFilter }),
      });
      return api.get<WATemplatesResponse>(`/wa-templates?${params}`);
    },
    enabled: !!workspace?.id,
  });

  // Sync templates mutation
  const syncMutation = useMutation<WATemplateSyncResponse, Error, void>({
    mutationFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
      });
      return api.post<WATemplateSyncResponse>(`/wa-templates/sync?${params}`);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['wa-templates', workspace?.id] });
      toast({
        title: 'Templates synced!',
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Sync failed',
        description: error.message || 'Failed to sync templates',
        variant: 'destructive',
      });
    },
  });

  const templates = waTemplatesData?.data || [];
  const filteredTemplates = templates.filter((template) => {
    if (searchQuery) {
      return template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
             template.bodyText.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const handleSelectTemplate = (template: WATemplate) => {
    onSelectTemplate(template);
    // Initialize variables from template
    if (template.variables && typeof template.variables === 'object') {
      const vars: Record<string, string> = {};
      const varKeys = Object.keys(template.variables);
      varKeys.forEach((key) => {
        vars[key] = '';
      });
      setTemplateVariables(vars);
      onVariablesChange?.(vars);
    }
  };

  const handleVariableChange = (key: string, value: string) => {
    const updated = { ...templateVariables, [key]: value };
    setTemplateVariables(updated);
    onVariablesChange?.(updated);
  };

  // Extract variable keys from template
  const getVariableKeys = (template: WATemplate): string[] => {
    if (!template.variables || typeof template.variables !== 'object') return [];
    return Object.keys(template.variables);
  };

  const selectedId = selectedTemplate?.id || '';

  return (
    <div className="space-y-4">
      {/* Header with Sync and Create buttons */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`${compact ? 'text-base' : 'text-lg'} font-semibold`}>Select WhatsApp Template</h3>
          {!compact && (
            <p className="text-sm text-muted-foreground">
              Choose an approved template or create a new one
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {compact ? (
            <Button
              variant="outline"
              size="icon"
              title="Sync templates"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
            >
              {syncMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => syncMutation.mutate()}
                disabled={syncMutation.isPending}
              >
                {syncMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Sync
                  </>
                )}
              </Button>
              <Button
                variant="default"
                size="sm"
                onClick={() => setShowCreateDialog(true)}
              >
                <Plus className="h-4 w-4 mr-2" />
                Create Template
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Search and Filters */}
      {!compact && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2">
            {['All', 'APPROVED', 'PENDING', 'REJECTED'].map((status) => (
              <Button
                key={status}
                variant={statusFilter === status ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter(status as any)}
              >
                {status}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Templates List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : compact ? (
        <div className="space-y-3">
          <div className="space-y-2">
            <label className="text-sm font-medium">Template Name</label>
            <Select
              value={selectedId}
              onValueChange={(id) => {
                const tpl = filteredTemplates.find((t) => t.id === id);
                if (tpl) handleSelectTemplate(tpl);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select template" />
              </SelectTrigger>
              <SelectContent>
                {filteredTemplates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Content</label>
            <Textarea
              value={selectedTemplate?.bodyText || ''}
              placeholder="Template preview will appear here"
              rows={6}
              readOnly
              className="font-mono text-sm"
            />
          </div>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">No templates found</p>
            <Button onClick={() => syncMutation.mutate()} variant="outline">
              <RefreshCw className="h-4 w-4 mr-2" />
              Sync Templates
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[400px] overflow-y-auto">
          {filteredTemplates.map((template) => {
            const StatusIcon = statusIcons[template.status] || Clock;
            const isSelected = selectedTemplate?.id === template.id;
            
            return (
              <Card
                key={template.id}
                className={`cursor-pointer transition-all hover:shadow-md ${
                  isSelected ? 'ring-2 ring-primary' : ''
                }`}
                onClick={() => handleSelectTemplate(template)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-base">{template.name}</CardTitle>
                      <CardDescription className="text-xs mt-1">
                        {template.language.toUpperCase()} • {template.category}
                      </CardDescription>
                    </div>
                    <Badge className={statusColors[template.status] || 'bg-gray-100'}>
                      <StatusIcon className="h-3 w-3 mr-1" />
                      {template.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="text-sm text-muted-foreground line-clamp-2">
                    {template.bodyText.substring(0, 100)}
                    {template.bodyText.length > 100 && '...'}
                  </div>
                  {template.variables && Object.keys(template.variables).length > 0 && (
                    <div className="text-xs text-muted-foreground mt-2">
                      Variables: {Object.keys(template.variables).join(', ')}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Selected Template Variables */}
      {selectedTemplate && getVariableKeys(selectedTemplate).length > 0 && (
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle className="text-base">Template Variables</CardTitle>
            <CardDescription>
              Fill in the variables for template: {selectedTemplate.name}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {getVariableKeys(selectedTemplate).map((key) => (
              <div key={key}>
                <label className="text-sm font-medium mb-1 block">
                  Variable {key}:
                </label>
                <Input
                  placeholder={`Enter value for variable ${key}`}
                  value={templateVariables[key] || ''}
                  onChange={(e) => handleVariableChange(key, e.target.value)}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Create Template Dialog */}
      {!compact && (
        <CreateWATemplateDialog
          open={showCreateDialog}
          onOpenChange={setShowCreateDialog}
          onSuccess={() => {
            setShowCreateDialog(false);
            syncMutation.mutate();
          }}
        />
      )}
    </div>
  );
}

