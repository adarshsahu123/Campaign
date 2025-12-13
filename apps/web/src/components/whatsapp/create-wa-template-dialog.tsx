'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Plus, X } from 'lucide-react';

const templateSchema = z.object({
  name: z.string().min(1, 'Template name is required').max(100),
  language: z.string().min(1, 'Language is required').default('en'),
  category: z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION']),
  headerText: z.string().optional(),
  bodyText: z.string().min(1, 'Body text is required'),
  footerText: z.string().optional(),
  variables: z.array(z.string()).optional(),
});

type TemplateForm = z.infer<typeof templateSchema>;

interface CreateWATemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function CreateWATemplateDialog({ open, onOpenChange, onSuccess }: CreateWATemplateDialogProps) {
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [variables, setVariables] = useState<string[]>(['1']);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
    setValue,
  } = useForm<TemplateForm>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      name: '',
      language: 'en',
      category: 'UTILITY',
      headerText: '',
      bodyText: '',
      footerText: '',
    },
  });

  const category = watch('category');
  const bodyText = watch('bodyText');

  // Extract variables from body text ({{1}}, {{2}}, etc.)
  const extractVariables = (text: string): string[] => {
    const matches = text.match(/\{\{(\d+)\}\}/g);
    if (!matches) return [];
    return [...new Set(matches.map(m => m.replace(/[{}]/g, '')))].sort((a, b) => parseInt(a) - parseInt(b));
  };

  // Update variables when body text changes
  useEffect(() => {
    if (bodyText) {
      const extracted = extractVariables(bodyText);
      if (extracted.length > 0) {
        setVariables(extracted);
      }
    }
  }, [bodyText]);

  const submitMutation = useMutation({
    mutationFn: async (data: TemplateForm) => {
      const components: any[] = [];

      // Header component
      if (data.headerText) {
        components.push({
          type: 'HEADER',
          format: 'TEXT',
          text: data.headerText,
        });
      }

      // Body component
      components.push({
        type: 'BODY',
        text: data.bodyText,
      });

      // Footer component
      if (data.footerText) {
        components.push({
          type: 'FOOTER',
          text: data.footerText,
        });
      }

      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
      });

      return api.post(`/wa-templates/submit?${params}`, {
        name: data.name,
        language: data.language,
        category: data.category,
        components,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wa-templates', workspace?.id] });
      toast({
        title: 'Template submitted!',
        description: 'Your template has been submitted to Meta for approval. It may take a few hours to be reviewed.',
      });
      reset();
      setVariables(['1']);
      onSuccess?.();
    },
    onError: (error: any) => {
      toast({
        title: 'Submission failed',
        description: error.message || 'Failed to submit template to Meta',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: TemplateForm) => {
    submitMutation.mutate(data);
  };

  const addVariable = () => {
    const nextVar = String(variables.length + 1);
    setVariables([...variables, nextVar]);
  };

  const removeVariable = (index: number) => {
    setVariables(variables.filter((_, i) => i !== index));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create WhatsApp Template</DialogTitle>
          <DialogDescription>
            Submit a new template to Meta for approval. Templates must follow Meta's guidelines.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Template Name */}
          <div>
            <Label htmlFor="name">Template Name *</Label>
            <Input
              id="name"
              placeholder="hello_world"
              {...register('name')}
            />
            {errors.name && (
              <p className="text-sm text-destructive mt-1">{errors.name.message}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Use lowercase letters, numbers, and underscores only
            </p>
          </div>

          {/* Language */}
          <div>
            <Label htmlFor="language">Language *</Label>
            <Select
              value={watch('language')}
              onValueChange={(value) => setValue('language', value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="hi">Hindi</SelectItem>
                <SelectItem value="mr">Marathi</SelectItem>
                <SelectItem value="gu">Gujarati</SelectItem>
                <SelectItem value="ta">Tamil</SelectItem>
                <SelectItem value="te">Telugu</SelectItem>
                <SelectItem value="kn">Kannada</SelectItem>
                <SelectItem value="ml">Malayalam</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Category */}
          <div>
            <Label htmlFor="category">Category *</Label>
            <Select
              value={watch('category')}
              onValueChange={(value: any) => setValue('category', value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="UTILITY">Utility</SelectItem>
                <SelectItem value="MARKETING">Marketing</SelectItem>
                <SelectItem value="AUTHENTICATION">Authentication</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              {category === 'MARKETING' && 'Marketing templates have stricter approval requirements'}
              {category === 'UTILITY' && 'Utility templates are for transactional messages'}
              {category === 'AUTHENTICATION' && 'Authentication templates are for OTPs and verification'}
            </p>
          </div>

          {/* Header Text (Optional) */}
          <div>
            <Label htmlFor="headerText">Header Text (Optional)</Label>
            <Input
              id="headerText"
              placeholder="Welcome!"
              {...register('headerText')}
              maxLength={60}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Maximum 60 characters
            </p>
          </div>

          {/* Body Text */}
          <div>
            <Label htmlFor="bodyText">Body Text *</Label>
            <Textarea
              id="bodyText"
              placeholder="Hello {{1}}, welcome to our service!"
              rows={6}
              {...register('bodyText')}
            />
            {errors.bodyText && (
              <p className="text-sm text-destructive mt-1">{errors.bodyText.message}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Use {'{{1}}'}, {'{{2}}'}, etc. for variables. Maximum 1024 characters.
            </p>
          </div>

          {/* Footer Text (Optional) */}
          <div>
            <Label htmlFor="footerText">Footer Text (Optional)</Label>
            <Input
              id="footerText"
              placeholder="Thank you for choosing us!"
              {...register('footerText')}
              maxLength={60}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Maximum 60 characters
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                reset();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitMutation.isPending}>
              {submitMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                'Submit to Meta'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

