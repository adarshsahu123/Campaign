'use client';

import { use } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Edit,
  Trash2,
  Users,
  Calendar,
  RefreshCw,
  Eye,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { formatNumber, formatDate } from '@/lib/utils';
import type { Segment, SegmentPreviewResponse } from '@/types/api';

interface SegmentDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function SegmentDetailPage({ params }: SegmentDetailPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch segment details
  const { data: segment, isLoading } = useQuery<Segment>({
    queryKey: ['segment', id, workspace?.id],
    queryFn: async () => {
      return api.get<Segment>(`/segments/${id}?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id && !!id,
  });

  // Fetch segment preview (contacts)
  const { data: previewData } = useQuery<SegmentPreviewResponse>({
    queryKey: ['segment-preview', id, workspace?.id],
    queryFn: async () => {
      return api.get<SegmentPreviewResponse>(`/segments/${id}/preview?workspaceId=${workspace?.id}&limit=10`);
    },
    enabled: !!workspace?.id && !!id,
  });

  const preview = previewData?.contacts || [];
  const previewTotal = previewData?.total || 0;

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async () => {
      return api.delete(`/segments/${id}?workspaceId=${workspace?.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['segments'] });
      toast({
        title: 'Segment deleted',
        description: 'Segment has been removed successfully',
      });
      router.push('/segments');
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to delete segment',
        description: error.message || 'Please try again',
        variant: 'destructive',
      });
    },
  });

  const handleDelete = () => {
    if (confirm('Are you sure you want to delete this segment? This action cannot be undone.')) {
      deleteMutation.mutate();
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
        <Header title="Segment Details" description="Loading..." />
        <div className="p-6 text-center">
          <div className="text-muted-foreground">Loading segment details...</div>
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
        title={segment.name}
        description={segment.description || 'Segment details and preview'}
      />

      <div className="p-6 space-y-6">
        {/* Actions Bar */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={() => router.push('/segments')}
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Segments
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => router.push(`/segments/${id}/edit`)}
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Segment Info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Contacts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <div className="text-3xl font-bold">
                  {formatNumber(segment.cachedCount || 0)}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Segment Type
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center">
                  <RefreshCw className="w-6 h-6 text-blue-500" />
                </div>
                <Badge variant={segment.isDynamic ? 'default' : 'outline'} className="text-lg px-4 py-2">
                  {segment.isDynamic ? 'Dynamic' : 'Static'}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Created
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-green-500" />
                </div>
                <div className="text-sm">
                  {formatDate(segment.createdAt)}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Segment Rules */}
        <Card>
          <CardHeader>
            <CardTitle>Segment Rules</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-muted/50 rounded-lg p-4">
              <pre className="text-sm overflow-x-auto">
                {JSON.stringify(segment.rules, null, 2)}
              </pre>
            </div>
          </CardContent>
        </Card>

        {/* Contact Preview */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Contact Preview</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  {previewTotal > 0 
                    ? `Showing ${Math.min(10, previewTotal)} of ${previewTotal} contacts`
                    : 'No contacts match this segment yet'}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  queryClient.invalidateQueries({ queryKey: ['segment-preview', id] });
                }}
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {preview.length > 0 ? (
              <div className="space-y-2">
                {preview.map((contact: any) => (
                  <motion.div
                    key={contact.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-1">
                      <div className="font-medium">
                        {contact.firstName || contact.lastName
                          ? `${contact.firstName || ''} ${contact.lastName || ''}`.trim()
                          : 'No name'}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {contact.email || contact.phone || 'No contact info'}
                      </div>
                      {contact.tags && contact.tags.length > 0 && (
                        <div className="flex gap-1 mt-2">
                          {contact.tags.map((tag: string) => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No contacts match this segment yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

