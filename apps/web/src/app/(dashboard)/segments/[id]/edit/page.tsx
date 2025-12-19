'use client';

import { use, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import type { Segment } from '@/types/api';

interface SegmentEditPageProps {
  params: Promise<{
    id: string;
  }>;
}

interface Rule {
  field: string;
  operator: string;
  value: string;
}

interface Condition {
  operator: 'AND' | 'OR';
  rules: Rule[];
}

const OPERATORS = [
  { value: 'equals', label: 'Equals' },
  { value: 'notEquals', label: 'Not Equals' },
  { value: 'contains', label: 'Contains' },
  { value: 'notContains', label: 'Not Contains' },
  { value: 'exists', label: 'Exists' },
  { value: 'notExists', label: 'Not Exists' },
  { value: 'hasTag', label: 'Has Tag' },
  { value: 'notHasTag', label: 'Not Has Tag' },
];

const FIELDS = [
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'firstName', label: 'First Name' },
  { value: 'lastName', label: 'Last Name' },
  { value: 'city', label: 'City' },
  { value: 'state', label: 'State' },
  { value: 'country', label: 'Country' },
  { value: 'tags', label: 'Tags' },
];

export default function SegmentEditPage({ params }: SegmentEditPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isDynamic, setIsDynamic] = useState(true);
  const [condition, setCondition] = useState<Condition>({
    operator: 'AND',
    rules: [{ field: 'email', operator: 'exists', value: '' }],
  });

  // Fetch segment details
  const { data: segment, isLoading } = useQuery<Segment>({
    queryKey: ['segment', id, workspace?.id],
    queryFn: async () => {
      return api.get<Segment>(`/segments/${id}?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id && !!id,
  });

  // Load segment data into form
  useEffect(() => {
    if (segment) {
      setName(segment.name || '');
      setDescription(segment.description || '');
      setIsDynamic(segment.isDynamic ?? true);
      if (segment.rules) {
        setCondition(segment.rules as Condition);
      }
    }
  }, [segment]);

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      return api.put(`/segments/${id}?workspaceId=${workspace?.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['segments'] });
      queryClient.invalidateQueries({ queryKey: ['segment', id] });
      toast({
        title: 'Segment updated',
        description: 'Your segment has been updated successfully',
      });
      router.push(`/segments/${id}`);
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to update segment',
        description: error.message || 'Please check your input and try again',
        variant: 'destructive',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast({
        title: 'Validation error',
        description: 'Please enter a segment name',
        variant: 'destructive',
      });
      return;
    }

    updateMutation.mutate({
      name: name.trim(),
      description: description.trim(),
      isDynamic,
      rules: condition,
    });
  };

  const addRule = () => {
    setCondition({
      ...condition,
      rules: [...condition.rules, { field: 'email', operator: 'exists', value: '' }],
    });
  };

  const removeRule = (index: number) => {
    if (condition.rules.length > 1) {
      setCondition({
        ...condition,
        rules: condition.rules.filter((_, i) => i !== index),
      });
    }
  };

  const updateRule = (index: number, field: keyof Rule, value: string) => {
    const newRules = [...condition.rules];
    newRules[index] = { ...newRules[index], [field]: value };
    setCondition({ ...condition, rules: newRules });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
        <Header title="Edit Segment" description="Loading..." />
        <div className="p-6 text-center">
          <div className="text-muted-foreground">Loading segment...</div>
        </div>
      </div>
    );
  }

  if (!segment) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
        <Header title="Segment Not Found" description="The segment you're looking for doesn't exist" />
        <div className="p-6">
          <Button onClick={() => router.push('/segments')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Segments
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <Header
        title="Edit Segment"
        description="Update segment rules and settings"
      />

      <div className="p-6">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Back Button */}
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(`/segments/${id}`)}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Segment
            </Button>

            {/* Basic Info */}
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Segment Name *
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Active Customers"
                    required
                  />
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Description
                  </label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe this segment..."
                    rows={3}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isDynamic}
                      onChange={(e) => setIsDynamic(e.target.checked)}
                      className="rounded"
                    />
                    <span className="text-sm font-medium">Dynamic Segment</span>
                  </label>
                  <p className="text-xs text-muted-foreground mt-1 ml-6">
                    Dynamic segments automatically update as contacts change
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Rules */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Segment Rules</CardTitle>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">Match</span>
                    <select
                      value={condition.operator}
                      onChange={(e) => setCondition({ ...condition, operator: e.target.value as 'AND' | 'OR' })}
                      className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="AND">ALL</option>
                      <option value="OR">ANY</option>
                    </select>
                    <span className="text-sm text-muted-foreground">of the following rules</span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {condition.rules.map((rule, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-4 border rounded-lg"
                  >
                    <div className="flex-1 grid grid-cols-3 gap-2">
                      <select
                        value={rule.field}
                        onChange={(e) => updateRule(index, 'field', e.target.value)}
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                      >
                        {FIELDS.map((field) => (
                          <option key={field.value} value={field.value}>
                            {field.label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={rule.operator}
                        onChange={(e) => updateRule(index, 'operator', e.target.value)}
                        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                      >
                        {OPERATORS.map((op) => (
                          <option key={op.value} value={op.value}>
                            {op.label}
                          </option>
                        ))}
                      </select>

                      <Input
                        value={rule.value}
                        onChange={(e) => updateRule(index, 'value', e.target.value)}
                        placeholder="Value"
                        disabled={rule.operator === 'exists' || rule.operator === 'notExists'}
                      />
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRule(index)}
                      disabled={condition.rules.length === 1}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </motion.div>
                ))}

                <Button
                  type="button"
                  variant="outline"
                  onClick={addRule}
                  className="w-full"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Rule
                </Button>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push(`/segments/${id}`)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateMutation.isPending}
              >
                <Save className="w-4 h-4 mr-2" />
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

