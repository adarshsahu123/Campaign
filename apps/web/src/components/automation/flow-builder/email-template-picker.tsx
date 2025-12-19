'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type SystemEmailTemplate = {
  name: string;
  category: string;
  description: string;
  thumbnail: string;
  subject: string;
  blocks: any[];
};

interface EmailTemplatePickerProps {
  value?: string;
  onSelectTemplate: (template: SystemEmailTemplate) => void;
}

export function EmailTemplatePicker({ value, onSelectTemplate }: EmailTemplatePickerProps) {
  const { data: templates, isLoading } = useQuery<SystemEmailTemplate[]>({
    queryKey: ['system-email-templates'],
    queryFn: async () => {
      return api.get<SystemEmailTemplate[]>('/templates/system/all');
    },
  });

  return (
    <Select
      value={value || ''}
      onValueChange={async (v) => {
        // Fetch by name to guarantee we always apply the latest server-side template
        // (prevents issues if the in-memory list is stale or mismatched).
        const encodedName = encodeURIComponent(v);
        const tpl = await api.get<SystemEmailTemplate>(`/templates/system/by-name/${encodedName}`);
        if (tpl) onSelectTemplate(tpl);
      }}
      disabled={isLoading}
    >
      <SelectTrigger>
        <SelectValue placeholder={isLoading ? 'Loading templates...' : 'Choose a template'} />
      </SelectTrigger>
      <SelectContent>
        {(templates || []).map((t) => (
          <SelectItem key={t.name} value={t.name}>
            {t.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}


