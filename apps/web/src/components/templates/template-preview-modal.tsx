'use client';

import { X, Smartphone, Monitor, Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmailPreview } from '@/components/shared';
import { generateEmailHtml } from '@viziqo/shared';

interface SystemTemplate {
  name: string;
  category: string;
  description: string;
  thumbnail: string;
  subject: string;
  blocks: any[];
}

interface TemplatePreviewModalProps {
  template: SystemTemplate;
  isOpen: boolean;
  onClose: () => void;
  onUse: () => void;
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

export function TemplatePreviewModal({ template, isOpen, onClose, onUse }: TemplatePreviewModalProps) {
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');

  if (!isOpen) return null;

  // Use shared HTML generation utility
  const htmlContent = generateEmailHtml(template.blocks);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <Card className="w-full max-w-6xl h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="border-b px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div>
              <h2 className="text-2xl font-bold">{template.name}</h2>
              <p className="text-sm text-muted-foreground mt-1">{template.description}</p>
            </div>
            <Badge className={categoryColors[template.category] || 'bg-gray-100 text-gray-700'}>
              {template.category}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {/* Preview Mode Toggle */}
            <div className="flex bg-muted rounded-lg p-1">
              <Button
                variant={previewMode === 'desktop' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setPreviewMode('desktop')}
              >
                <Monitor className="h-4 w-4" />
              </Button>
              <Button
                variant={previewMode === 'mobile' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setPreviewMode('mobile')}
              >
                <Smartphone className="h-4 w-4" />
              </Button>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Preview Content */}
        <div className="flex-1 overflow-auto bg-gray-100 dark:bg-gray-900 p-6">
          <div className="flex items-center justify-center min-h-full">
            <div
              className={`bg-white shadow-xl transition-all ${
                previewMode === 'mobile' ? 'w-[375px]' : 'w-full max-w-[600px]'
              }`}
              style={{ 
                height: previewMode === 'mobile' ? '667px' : 'auto',
                overflow: previewMode === 'mobile' ? 'auto' : 'visible'
              }}
            >
              <iframe
                srcDoc={htmlContent}
                className="w-full h-full border-0"
                style={{ minHeight: previewMode === 'desktop' ? '600px' : 'auto' }}
                title="Email Preview"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            <strong>Subject:</strong> {template.subject}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button variant="default" onClick={onUse}>
              <Check className="h-4 w-4 mr-2" />
              Use This Template
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

