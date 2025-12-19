'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Plus,
  Search,
  MoreVertical,
  FileText,
  Eye,
  Edit,
  Trash2,
  Copy,
  ExternalLink,
  ClipboardCopy,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface Form {
  id: string;
  name: string;
  description?: string;
  slug: string;
  isPublished: boolean;
  views: number;
  submissions: number;
  createdAt: string;
  updatedAt: string;
  _count?: {
    formSubmissions: number;
  };
}

export default function FormsPage() {
  const router = useRouter();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const workspaceId = workspace?.id;

  const [search, setSearch] = useState('');
  const [deleteFormId, setDeleteFormId] = useState<string | null>(null);

  // Fetch forms
  const { data: forms, isLoading } = useQuery<Form[]>({
    queryKey: ['forms', workspaceId],
    queryFn: async () => {
      if (!workspaceId) return [];
      return api.get(`/forms?workspaceId=${workspaceId}`);
    },
    enabled: !!workspaceId,
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (formId: string) => {
      return api.delete(`/forms/${formId}?workspaceId=${workspaceId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forms', workspaceId] });
      toast({ title: 'Form deleted', description: 'The form has been deleted successfully' });
      setDeleteFormId(null);
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete form', variant: 'destructive' });
    },
  });

  // Toggle publish mutation
  const togglePublishMutation = useMutation({
    mutationFn: async ({ formId, isPublished }: { formId: string; isPublished: boolean }) => {
      return api.patch(`/forms/${formId}?workspaceId=${workspaceId}`, { isPublished });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['forms', workspaceId] });
      toast({
        title: variables.isPublished ? 'Form published' : 'Form unpublished',
        description: variables.isPublished
          ? 'Your form is now live and accepting submissions'
          : 'Your form is no longer accepting submissions',
      });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update form', variant: 'destructive' });
    },
  });

  const copyFormUrl = (slug: string) => {
    const url = `${window.location.origin}/f/${slug}`;
    navigator.clipboard.writeText(url);
    toast({ title: 'Copied!', description: 'Form URL copied to clipboard' });
  };

  const filteredForms = forms?.filter(
    (form) =>
      form.name.toLowerCase().includes(search.toLowerCase()) ||
      form.description?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <Header title="Forms" description="Create and manage lead capture forms" />

      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Actions Bar */}
        <div className="flex items-center justify-between mb-6">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search forms..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button onClick={() => router.push('/forms/new')}>
            <Plus className="h-4 w-4 mr-2" />
            Create Form
          </Button>
        </div>

        {/* Forms Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-48" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-4 w-24" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredForms && filteredForms.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredForms.map((form) => (
              <Card key={form.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 flex-1 min-w-0">
                      <CardTitle className="text-lg truncate">{form.name}</CardTitle>
                      {form.description && (
                        <CardDescription className="line-clamp-2">{form.description}</CardDescription>
                      )}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => router.push(`/forms/${form.id}`)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View Submissions
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => router.push(`/forms/${form.id}/edit`)}>
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => copyFormUrl(form.slug)}>
                          <ClipboardCopy className="h-4 w-4 mr-2" />
                          Copy URL
                        </DropdownMenuItem>
                        {form.isPublished && (
                          <DropdownMenuItem onClick={() => window.open(`/f/${form.slug}`, '_blank')}>
                            <ExternalLink className="h-4 w-4 mr-2" />
                            Open Form
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() =>
                            togglePublishMutation.mutate({ formId: form.id, isPublished: !form.isPublished })
                          }
                        >
                          {form.isPublished ? (
                            <>
                              <Eye className="h-4 w-4 mr-2" />
                              Unpublish
                            </>
                          ) : (
                            <>
                              <Eye className="h-4 w-4 mr-2" />
                              Publish
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setDeleteFormId(form.id)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" />
                        {form.views || 0} views
                      </span>
                      <span className="flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {form._count?.formSubmissions || form.submissions || 0} submissions
                      </span>
                    </div>
                    <Badge variant={form.isPublished ? 'default' : 'secondary'}>
                      {form.isPublished ? 'Published' : 'Draft'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-3">
                    Updated {formatDistanceToNow(new Date(form.updatedAt), { addSuffix: true })}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <div className="p-4 rounded-full bg-muted mb-4">
                <FileText className="h-12 w-12 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-semibold mb-2">No forms yet</h3>
              <p className="text-muted-foreground text-center mb-6 max-w-md">
                Create your first form to start capturing leads and growing your contact list.
              </p>
              <Button onClick={() => router.push('/forms/new')}>
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Form
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteFormId} onOpenChange={() => setDeleteFormId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Form</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this form? This action cannot be undone and all submissions will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteFormId && deleteMutation.mutate(deleteFormId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}





