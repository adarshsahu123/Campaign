'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { Search, Eye, Loader2, Sparkles, Mail } from 'lucide-react';
import { TemplatePreviewModal } from '@/components/templates/template-preview-modal';
import { useToast } from '@/hooks/use-toast';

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

export default function TemplatesPage() {
  const router = useRouter();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<SystemTemplate | null>(null);

  // Fetch system templates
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
  });

  // Fetch categories
  const { data: categories = [] } = useQuery<string[]>({
    queryKey: ['template-categories'],
    queryFn: async () => {
      return api.get('/templates/system/categories');
    },
  });

  const allCategories = ['All', ...categories];

  const handleUseTemplate = (template: SystemTemplate) => {
    console.log('📝 Using template:', template.name);
    
    // Navigate with template name in URL - backend will fetch it
    const encodedName = encodeURIComponent(template.name);
    router.push(`/campaigns/new?channel=EMAIL&templateName=${encodedName}`);
  };

  return (
    <>
      <Header title="Email Templates" />

      <div className="p-6 space-y-6">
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
      </div>

      {/* Preview Modal */}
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

