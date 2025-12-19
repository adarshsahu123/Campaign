'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Save, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import { EmailBlock } from '@/components/email-builder/email-builder-v3';

const templateSchema = z.object({
  name: z.string().min(1, 'Template name is required').max(100, 'Template name must be less than 100 characters'),
  description: z.string().max(500, 'Description must be less than 500 characters').optional(),
  category: z.string().optional(),
});

type TemplateForm = z.infer<typeof templateSchema>;

interface SaveTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blocks: EmailBlock[];
  subject?: string;
}

export function SaveTemplateDialog({ open, onOpenChange, blocks, subject }: SaveTemplateDialogProps) {
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<TemplateForm>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      name: '',
      description: '',
      category: '',
    },
  });

  const saveTemplateMutation = useMutation({
    mutationFn: async (data: TemplateForm) => {
      return api.post(`/templates?workspaceId=${workspace?.id}`, {
        name: data.name,
        description: data.description,
        channel: 'EMAIL',
        content: {
          blocks,
          subject,
        },
        category: data.category || 'Custom',
        tags: [],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates', workspace?.id] });
      toast({
        title: 'Template saved!',
        description: 'Your template has been saved successfully',
      });
      reset();
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to save template',
        description: error.message || 'An error occurred while saving the template',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: TemplateForm) => {
    if (blocks.length === 0) {
      toast({
        title: 'No content to save',
        description: 'Please add at least one block to your email before saving as template',
        variant: 'destructive',
      });
      return;
    }

    saveTemplateMutation.mutate(data);
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => onOpenChange(false)}
          className="absolute inset-0 bg-black/50"
        />

        {/* Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          onClick={(e) => e.stopPropagation()}
          className="relative z-50 w-full max-w-md bg-background rounded-xl shadow-lg border"
        >
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-semibold">Save as Template</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Save your email design as a reusable template
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onOpenChange(false)}
                disabled={saveTemplateMutation.isPending}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">
                  Template Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="e.g., Welcome Email, Newsletter Template"
                  {...register('name')}
                  disabled={saveTemplateMutation.isPending}
                />
                {errors.name && (
                  <p className="text-sm text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Describe what this template is used for..."
                  rows={3}
                  {...register('description')}
                  disabled={saveTemplateMutation.isPending}
                />
                {errors.description && (
                  <p className="text-sm text-destructive">{errors.description.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  placeholder="e.g., Marketing, Transactional, Newsletter"
                  {...register('category')}
                  disabled={saveTemplateMutation.isPending}
                />
                {errors.category && (
                  <p className="text-sm text-destructive">{errors.category.message}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={saveTemplateMutation.isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saveTemplateMutation.isPending}>
                  {saveTemplateMutation.isPending ? (
                    <>
                      <div className="w-4 h-4 mr-2 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save Template
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

