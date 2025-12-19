'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { Search, Eye, Loader2, Sparkles, Mail, MessageCircle, RefreshCw, CheckCircle2, Clock, XCircle, Download, Plus } from 'lucide-react';
import { TemplatePreviewModal } from '@/components/templates/template-preview-modal';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { CreateWATemplateDialog } from '@/components/whatsapp/create-wa-template-dialog';
import { useToast } from '@/hooks/use-toast';
import type { WATemplate, WATemplatesResponse, WATemplateSyncResponse } from '@/types/api';

interface SystemTemplate {
  name: string;
  category: string;
  description: string;
  thumbnail: string;
  subject: string;
  blocks: any[];
}

const categoryColors: Record<string, string> = {
  'Onboarding': 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  'Newsletter': 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
  'Marketing': 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  'Events': 'bg-pink-100 text-pink-700 dark:bg-pink-900 dark:text-pink-300',
  'E-commerce': 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
  'Transactional': 'bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300',
  'Engagement': 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300',
  'Seasonal': 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
};

const waCategoryColors: Record<string, string> = {
  'MARKETING': 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  'UTILITY': 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  'AUTHENTICATION': 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
};

const waStatusColors: Record<string, string> = {
  'APPROVED': 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  'PENDING': 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
  'REJECTED': 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
};

const waStatusIcons: Record<string, any> = {
  'APPROVED': CheckCircle2,
  'PENDING': Clock,
  'REJECTED': XCircle,
};

export default function TemplatesPage() {
  const router = useRouter();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState<'email' | 'whatsapp'>('email');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [waStatusFilter, setWaStatusFilter] = useState<'APPROVED' | 'PENDING' | 'REJECTED' | 'All'>('All');
  const [previewTemplate, setPreviewTemplate] = useState<SystemTemplate | null>(null);
  const [showCreateWADialog, setShowCreateWADialog] = useState(false);

  // Fetch system email templates
  const { data: systemTemplates = [], isLoading: isLoadingTemplates } = useQuery<SystemTemplate[]>({
    queryKey: ['system-templates', selectedCategory, searchQuery],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedCategory !== 'All') {
        params.append('category', selectedCategory);
      }
      if (searchQuery) {
        params.append('search', searchQuery);
      }
      return api.get(`/templates/system/all?${params.toString()}`);
    },
    enabled: activeTab === 'email',
  });

  // Fetch WhatsApp templates
  const { data: waTemplatesData, isLoading: isLoadingWATemplates } = useQuery<WATemplatesResponse>({
    queryKey: ['wa-templates', workspace?.id, waStatusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        ...(waStatusFilter !== 'All' && { status: waStatusFilter }),
      });
      return api.get<WATemplatesResponse>(`/wa-templates?${params}`);
    },
    enabled: activeTab === 'whatsapp' && !!workspace?.id,
  });

  // Sync WhatsApp templates mutation
  const syncTemplatesMutation = useMutation<WATemplateSyncResponse, Error, void>({
    mutationFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        ...(waStatusFilter !== 'All' && { status: waStatusFilter }),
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
        description: error.message || 'Failed to sync templates from Meta',
        variant: 'destructive',
      });
    },
  });

  // Fetch categories
  const { data: categories = [] } = useQuery<string[]>({
    queryKey: ['template-categories'],
    queryFn: async () => {
      return api.get('/templates/system/categories');
    },
    enabled: activeTab === 'email',
  });

  const allCategories = ['All', ...categories];
  const waTemplates = waTemplatesData?.data || [];

  const handleUseTemplate = (template: SystemTemplate) => {
    console.log('📝 Using template:', template.name);
    
    // Navigate with template name in URL - backend will fetch it
    const encodedName = encodeURIComponent(template.name);
    router.push(`/campaigns/new?channel=EMAIL&templateName=${encodedName}`);
  };

  const handleUseWATemplate = (template: WATemplate) => {
    router.push(`/campaigns/new?channel=WHATSAPP&templateName=${template.name}`);
  };

  return (
    <>
      <Header title="Templates" description="Manage your email and WhatsApp templates" />

      <div className="p-6 space-y-6">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'email' | 'whatsapp')}>
          <TabsList>
            <TabsTrigger value="email">
              <Mail className="h-4 w-4 mr-2" />
              Email Templates
            </TabsTrigger>
            <TabsTrigger value="whatsapp">
              <MessageCircle className="h-4 w-4 mr-2" />
              WhatsApp Templates
            </TabsTrigger>
          </TabsList>

          {/* Email Templates Tab */}
          <TabsContent value="email" className="space-y-6">
            {/* Hero Section */}
            <Card className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950 dark:to-purple-950 border-none">
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
                    <Sparkles className="h-8 w-8 text-blue-600" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Professional Email Templates</h2>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">
                      Choose from {systemTemplates.length} professionally designed templates to get started quickly
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search templates..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              {/* Categories */}
              <div className="flex flex-wrap gap-2">
                {allCategories.map((category) => (
                  <Button
                    key={category}
                    variant={selectedCategory === category ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setSelectedCategory(category)}
                  >
                    {category}
                  </Button>
                ))}
              </div>
            </div>

            {/* Templates Grid */}
            {isLoadingTemplates ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
              </div>
            ) : systemTemplates.length === 0 ? (
              <Card>
                <CardContent className="py-20 text-center">
                  <Mail className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No templates found</h3>
                  <p className="text-muted-foreground">
                    {searchQuery || selectedCategory !== 'All'
                      ? 'Try adjusting your filters'
                      : 'No templates available'}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {systemTemplates.map((template, index) => (
                  <Card key={index} className="hover:shadow-lg transition-shadow overflow-hidden group">
                    {/* Template Preview Image */}
                    <div className="relative h-48 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900 flex items-center justify-center overflow-hidden">
                      <Mail className="h-20 w-20 text-gray-400 dark:text-gray-600" />
                      
                      {/* Overlay on hover */}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setPreviewTemplate(template)}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Preview
                        </Button>
                      </div>
                    </div>

                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg">{template.name}</CardTitle>
                          <CardDescription className="mt-1">{template.description}</CardDescription>
                        </div>
                        <Badge className={categoryColors[template.category] || 'bg-gray-100 text-gray-700'}>
                          {template.category}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent>
                      <div className="text-sm text-muted-foreground">
                        <strong>Subject:</strong> {template.subject.substring(0, 50)}
                        {template.subject.length > 50 && '...'}
                      </div>
                    </CardContent>

                    <CardFooter className="flex gap-2">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={() => setPreviewTemplate(template)}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        Preview
                      </Button>
                      <Button
                        variant="default"
                        className="flex-1"
                        onClick={() => handleUseTemplate(template)}
                      >
                        Use Template
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* WhatsApp Templates Tab */}
          <TabsContent value="whatsapp" className="space-y-6">
            {/* Hero Section */}
            <Card className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 border-none">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
                      <MessageCircle className="h-8 w-8 text-green-600" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">WhatsApp Templates</h2>
                      <p className="text-gray-600 dark:text-gray-400 mt-1">
                        {waTemplates.length} templates synced from Meta WhatsApp Business API
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => syncTemplatesMutation.mutate()}
                    disabled={syncTemplatesMutation.isPending}
                    variant="outline"
                  >
                    {syncTemplatesMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Syncing...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Sync from Meta
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search WhatsApp templates..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              {/* Status Filter */}
              <div className="flex flex-wrap gap-2">
                {['All', 'APPROVED', 'PENDING', 'REJECTED'].map((status) => (
                  <Button
                    key={status}
                    variant={waStatusFilter === status ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setWaStatusFilter(status as any)}
                  >
                    {status}
                  </Button>
                ))}
              </div>
            </div>

            {/* Templates Grid */}
            {isLoadingWATemplates ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-green-600" />
              </div>
            ) : waTemplates.length === 0 ? (
              <Card>
                <CardContent className="py-20 text-center">
                  <MessageCircle className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No WhatsApp templates found</h3>
                  <p className="text-muted-foreground mb-4">
                    {searchQuery || waStatusFilter !== 'All'
                      ? 'Try adjusting your filters or sync templates from Meta'
                      : 'Click "Sync from Meta" to fetch your approved templates'}
                  </p>
                  <Button onClick={() => syncTemplatesMutation.mutate()}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Sync Templates
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {waTemplates
                  .filter((template: WATemplate) => {
                    if (searchQuery) {
                      return template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                             template.bodyText.toLowerCase().includes(searchQuery.toLowerCase());
                    }
                    return true;
                  })
                  .map((template: WATemplate) => {
                    const StatusIcon = waStatusIcons[template.status] || Clock;
                    return (
                      <Card key={template.id} className="hover:shadow-lg transition-shadow overflow-hidden">
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <CardTitle className="text-lg">{template.name}</CardTitle>
                              <CardDescription className="mt-1">
                                Language: {template.language.toUpperCase()}
                              </CardDescription>
                            </div>
                            <div className="flex flex-col gap-2">
                              <Badge className={waCategoryColors[template.category] || 'bg-gray-100 text-gray-700'}>
                                {template.category}
                              </Badge>
                              <Badge className={waStatusColors[template.status] || 'bg-gray-100 text-gray-700'}>
                                <StatusIcon className="h-3 w-3 mr-1" />
                                {template.status}
                              </Badge>
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent>
                          <div className="space-y-2">
                            {template.headerContent && (
                              <div className="text-sm">
                                <strong>Header:</strong> {template.headerContent.substring(0, 50)}
                                {template.headerContent.length > 50 && '...'}
                              </div>
                            )}
                            <div className="text-sm text-muted-foreground">
                              <strong>Body:</strong> {template.bodyText.substring(0, 100)}
                              {template.bodyText.length > 100 && '...'}
                            </div>
                            {template.footerText && (
                              <div className="text-sm text-muted-foreground">
                                <strong>Footer:</strong> {template.footerText.substring(0, 50)}
                                {template.footerText.length > 50 && '...'}
                              </div>
                            )}
                            {template.variables && Object.keys(template.variables).length > 0 && (
                              <div className="text-xs text-muted-foreground">
                                Variables: {Object.keys(template.variables).join(', ')}
                              </div>
                            )}
                            {template.rejectionReason && (
                              <div className="text-xs text-red-600 dark:text-red-400">
                                <strong>Rejected:</strong> {template.rejectionReason}
                              </div>
                            )}
                          </div>
                        </CardContent>

                        <CardFooter className="flex gap-2">
                          <Button
                            variant="outline"
                            className="flex-1"
                            onClick={() => handleUseWATemplate(template)}
                            disabled={template.status !== 'APPROVED'}
                          >
                            Use Template
                          </Button>
                        </CardFooter>
                      </Card>
                    );
                  })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Preview Modal (Email Templates) */}
      {previewTemplate && (
        <TemplatePreviewModal
          template={previewTemplate}
          isOpen={!!previewTemplate}
          onClose={() => setPreviewTemplate(null)}
          onUse={() => {
            handleUseTemplate(previewTemplate);
            setPreviewTemplate(null);
          }}
        />
      )}
    </>
  );
}
