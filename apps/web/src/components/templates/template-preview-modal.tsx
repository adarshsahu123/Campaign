'use client';

import { X, Smartphone, Monitor, Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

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

  // Generate HTML preview
  const generatePreviewHtml = () => {
    let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5; }
    .email-container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
    .block { padding: 20px; }
    .text-left { text-align: left; }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    img { max-width: 100%; height: auto; }
    .button { display: inline-block; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; }
    .divider { border: 0; border-top: 1px solid #e0e0e0; margin: 0; }
  </style>
</head>
<body>
  <div class="email-container">
`;

    template.blocks.forEach((block: any) => {
      const align = block.content?.align || 'left';
      html += `    <div class="block text-${align}">\n`;

      switch (block.type) {
        case 'text':
          html += block.content?.text || '';
          break;
        case 'image':
          if (block.content?.imageUrl) {
            html += `<img src="${block.content.imageUrl}" alt="${block.content.altText || 'Image'}" style="max-width: 100%; height: auto;" />`;
          }
          break;
        case 'button':
          html += `<a href="${block.content?.url || '#'}" class="button" style="background-color: ${block.content?.backgroundColor || '#007bff'}; color: ${block.content?.textColor || '#ffffff'};">${block.content?.text || 'Click here'}</a>`;
          break;
        case 'divider':
          html += `<hr class="divider" />`;
          break;
        case 'spacer':
          html += `<div style="height: ${block.content?.height || 20}px;"></div>`;
          break;
      }

      html += `    </div>\n`;
    });

    html += `  </div>\n</body>\n</html>`;
    return html;
  };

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
                srcDoc={generatePreviewHtml()}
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

