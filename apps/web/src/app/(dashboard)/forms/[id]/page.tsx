'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  Edit,
  ExternalLink,
  Eye,
  FileText,
  Search,
  Download,
  ClipboardCopy,
  User,
  UserPlus,
  Loader2,
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';

interface FormField {
  id: string;
  type: string;
  label: string;
}

interface Form {
  id: string;
  name: string;
  description?: string;
  slug: string;
  fields: FormField[];
  isPublished: boolean;
  views: number;
  submissions: number;
  createdAt: string;
}

interface Submission {
  id: string;
  data: Record<string, any>;
  createdAt: string;
  ipAddress?: string;
  contact?: {
    id: string;
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
  };
}

interface SubmissionsResponse {
  submissions: Submission[];
  total: number;
  limit: number;
  offset: number;
}

export default function FormSubmissionsPage() {
  const router = useRouter();
  const params = useParams();
  const formId = params.id as string;
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const workspaceId = workspace?.id;

  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [creatingContactFor, setCreatingContactFor] = useState<string | null>(null);
  const limit = 20;

  // Create contact mutation
  const createContactMutation = useMutation({
    mutationFn: async (submissionId: string) => {
      return api.post(`/forms/submissions/${submissionId}/create-contact?workspaceId=${workspaceId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['form-submissions', formId] });
      toast({ title: 'Contact created', description: 'Contact has been added to your contacts list' });
      setCreatingContactFor(null);
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to create contact',
        description: error?.message || 'An error occurred',
        variant: 'destructive',
      });
      setCreatingContactFor(null);
    },
  });

  const handleCreateContact = (submissionId: string) => {
    setCreatingContactFor(submissionId);
    createContactMutation.mutate(submissionId);
  };

  // Fetch form
  const { data: form, isLoading: isLoadingForm } = useQuery<Form>({
    queryKey: ['form', formId, workspaceId],
    queryFn: async () => {
      return api.get(`/forms/${formId}?workspaceId=${workspaceId}`);
    },
    enabled: !!workspaceId && !!formId,
  });

  // Fetch submissions
  const { data: submissionsData, isLoading: isLoadingSubmissions } = useQuery<SubmissionsResponse>({
    queryKey: ['form-submissions', formId, workspaceId, offset],
    queryFn: async () => {
      return api.get(`/forms/${formId}/submissions?workspaceId=${workspaceId}&limit=${limit}&offset=${offset}`);
    },
    enabled: !!workspaceId && !!formId,
  });

  const copyFormUrl = () => {
    if (form) {
      const url = `${window.location.origin}/f/${form.slug}`;
      navigator.clipboard.writeText(url);
      toast({ title: 'Copied!', description: 'Form URL copied to clipboard' });
    }
  };

  const exportSubmissions = () => {
    if (!form || !submissionsData?.submissions.length) return;

    const fields = form.fields;
    const headers = ['Submitted At', 'Contact', ...fields.map((f) => f.label)];
    const rows = submissionsData.submissions.map((sub) => [
      format(new Date(sub.createdAt), 'yyyy-MM-dd HH:mm'),
      sub.contact?.email || sub.contact?.phone || 'Anonymous',
      ...fields.map((f) => sub.data[f.id] || ''),
    ]);

    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${form.name}-submissions.csv`;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({ title: 'Exported', description: 'Submissions exported to CSV' });
  };

  const submissions = submissionsData?.submissions || [];
  const total = submissionsData?.total || 0;
  const totalPages = Math.ceil(total / limit);
  const currentPage = Math.floor(offset / limit) + 1;

  if (isLoadingForm) {
    return (
      <>
        <Header title="Form Submissions" />
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <Skeleton className="h-10 w-32 mb-6" />
          <Skeleton className="h-64 w-full" />
        </div>
      </>
    );
  }

  if (!form) {
    return (
      <>
        <Header title="Form Not Found" />
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <p className="text-muted-foreground mb-4">Form not found</p>
              <Button onClick={() => router.push('/forms')}>Back to Forms</Button>
            </CardContent>
          </Card>
        </div>
      </>
    );
  }

  return (
    <>
      <Header title={form.name} description="View form submissions" />

      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-6">
          <Button variant="ghost" onClick={() => router.push('/forms')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Forms
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={copyFormUrl}>
              <ClipboardCopy className="h-4 w-4 mr-2" />
              Copy URL
            </Button>
            {form.isPublished && (
              <Button variant="outline" onClick={() => window.open(`/f/${form.slug}`, '_blank')}>
                <ExternalLink className="h-4 w-4 mr-2" />
                Open Form
              </Button>
            )}
            <Button variant="outline" onClick={() => router.push(`/forms/${formId}/edit`)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge variant={form.isPublished ? 'default' : 'secondary'} className="mt-1">
                    {form.isPublished ? 'Published' : 'Draft'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Views</p>
                  <p className="text-2xl font-bold">{form.views || 0}</p>
                </div>
                <Eye className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Submissions</p>
                  <p className="text-2xl font-bold">{total}</p>
                </div>
                <FileText className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Conversion Rate</p>
                  <p className="text-2xl font-bold">
                    {form.views > 0 ? ((total / form.views) * 100).toFixed(1) : 0}%
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Submissions Table */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Submissions</CardTitle>
                <CardDescription>{total} total submissions</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={exportSubmissions} disabled={submissions.length === 0}>
                  <Download className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoadingSubmissions ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : submissions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <FileText className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No submissions yet</p>
                {form.isPublished && (
                  <p className="text-sm text-muted-foreground mt-2">
                    Share your form URL to start collecting submissions
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Contact</TableHead>
                        {form.fields.slice(0, 3).map((field) => (
                          <TableHead key={field.id}>{field.label}</TableHead>
                        ))}
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {submissions.map((submission) => (
                        <TableRow key={submission.id}>
                          <TableCell className="whitespace-nowrap">
                            {formatDistanceToNow(new Date(submission.createdAt), { addSuffix: true })}
                          </TableCell>
                          <TableCell>
                            {submission.contact ? (
                              <div className="flex items-center gap-2">
                                <User className="h-4 w-4 text-muted-foreground" />
                                <span>
                                  {submission.contact.firstName || submission.contact.email || submission.contact.phone}
                                </span>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          {form.fields.slice(0, 3).map((field) => (
                            <TableCell key={field.id} className="max-w-[200px] truncate">
                              {submission.data[field.id] || '-'}
                            </TableCell>
                          ))}
                          <TableCell className="text-right">
                            {!submission.contact && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleCreateContact(submission.id)}
                                disabled={creatingContactFor === submission.id}
                              >
                                {creatingContactFor === submission.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <UserPlus className="h-4 w-4 mr-1" />
                                    Add Contact
                                  </>
                                )}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <p className="text-sm text-muted-foreground">
                      Showing {offset + 1} to {Math.min(offset + limit, total)} of {total}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setOffset(Math.max(0, offset - limit))}
                        disabled={offset === 0}
                      >
                        Previous
                      </Button>
                      <span className="text-sm">
                        Page {currentPage} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setOffset(offset + limit)}
                        disabled={currentPage >= totalPages}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

