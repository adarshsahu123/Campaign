'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type WorkspaceTemplate = {
  id: string;
  name: string;
  channel: 'EMAIL' | 'SMS' | 'WHATSAPP';
  content: any;
  category?: string;
};

interface SmsTemplatePickerProps {
  workspaceId: string;
  value?: string;
  onSelectTemplate: (t: WorkspaceTemplate) => void;
}

export function SmsTemplatePicker({ workspaceId, value, onSelectTemplate }: SmsTemplatePickerProps) {
  const { data: templates, isLoading } = useQuery<WorkspaceTemplate[]>({
    queryKey: ['templates', workspaceId, 'SMS'],
    queryFn: async () => {
      return api.get<WorkspaceTemplate[]>(`/templates?workspaceId=${workspaceId}&channel=SMS`);
    },
    enabled: !!workspaceId,
  });

  const byId = React.useMemo(() => {
    const map = new Map<string, WorkspaceTemplate>();
    (templates || []).forEach((t) => map.set(t.id, t));
    return map;
  }, [templates]);

  return (
    <Select
      value={value || ''}
      onValueChange={(id) => {
        const t = byId.get(id);
        if (t) onSelectTemplate(t);
      }}
      disabled={isLoading || !workspaceId}
    >
      <SelectTrigger>
        <SelectValue placeholder={isLoading ? 'Loading templates...' : 'Choose a saved SMS template'} />
      </SelectTrigger>
      <SelectContent>
        {(templates || []).map((t) => (
          <SelectItem key={t.id} value={t.id}>
            {t.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}


