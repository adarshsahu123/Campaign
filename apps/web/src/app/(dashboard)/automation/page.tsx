'use client';

import React from 'react';
import { Header } from '@/components/layout/header';
import { AutomationList } from '@/components/automation/automation-list';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import type { Automation, AutomationStatus } from '@/components/automation/types';

export default function AutomationPage() {
  const router = useRouter();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const workspaceId = workspace?.id;

  // Fetch automations
  const { data: automations = [], isLoading } = useQuery({
    queryKey: ['automations', workspaceId],
    queryFn: async () => {
      if (!workspaceId) return [];
      const response = await api.get<Automation[]>(`/automations?workspaceId=${workspaceId}`);
      return response;
    },
    enabled: !!workspaceId,
  });

  // Toggle status mutation
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AutomationStatus }) => {
      if (!workspaceId) throw new Error('Workspace ID is required');
      return api.patch(`/automations/${id}/status?workspaceId=${workspaceId}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automations', workspaceId] });
      toast({
        title: 'Status updated',
        description: 'Automation status has been updated successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to update status',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

  // Delete mutation with optimistic update
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!workspaceId) throw new Error('Workspace ID is required');
      return api.delete(`/automations/${id}?workspaceId=${workspaceId}`);
    },
    onMutate: async (id: string) => {
      // Cancel any outgoing refetches (so they don't overwrite our optimistic update)
      await queryClient.cancelQueries({ queryKey: ['automations', workspaceId] });

      // Snapshot the previous value
      const previousAutomations = queryClient.getQueryData<Automation[]>(['automations', workspaceId]);

      // Optimistically update to the new value
      if (previousAutomations) {
        queryClient.setQueryData<Automation[]>(
          ['automations', workspaceId],
          previousAutomations.filter((automation) => automation.id !== id)
        );
      }

      // Return a context object with the snapshotted value
      return { previousAutomations };
    },
    onError: (error: any, id: string, context: any) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousAutomations) {
        queryClient.setQueryData(['automations', workspaceId], context.previousAutomations);
      }
      toast({
        title: 'Failed to delete',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
    onSuccess: () => {
      // No need to invalidate - optimistic update already removed it from UI
      // The cache is already correct, so no refetch needed
      toast({
        title: 'Automation deleted',
        description: 'The automation has been deleted successfully',
      });
    },
  });

  // Duplicate mutation
  const duplicateMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!workspaceId) throw new Error('Workspace ID is required');
      return api.post(`/automations/${id}/duplicate?workspaceId=${workspaceId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automations', workspaceId] });
      toast({
        title: 'Automation duplicated',
        description: 'A copy of the automation has been created',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to duplicate',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

  const handleCreate = () => {
    router.push('/automation/new');
  };

  const handleEdit = (id: string) => {
    router.push(`/automation/${id}/edit`);
  };

  const handleView = (id: string) => {
    router.push(`/automation/${id}`);
  };

  const handleToggleStatus = (id: string, newStatus: AutomationStatus) => {
    toggleStatusMutation.mutate({ id, status: newStatus });
  };

  const handleDelete = (id: string) => {
    // Prevent multiple calls
    if (deleteMutation.isPending) {
      return;
    }
    
    if (window.confirm('Are you sure you want to delete this automation? This action cannot be undone.')) {
      deleteMutation.mutate(id);
    }
  };

  const handleDuplicate = (id: string) => {
    duplicateMutation.mutate(id);
  };

  if (isLoading) {
    return (
      <>
        <Header title="Automation" description="Create and manage your marketing automation workflows" />
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">Loading automations...</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Header title="Automation" description="Create and manage your marketing automation workflows" />
      <div className="p-6">
        <AutomationList
          automations={automations}
          onCreate={handleCreate}
          onEdit={handleEdit}
          onView={handleView}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
          onToggleStatus={handleToggleStatus}
        />
      </div>
    </>
  );
}


