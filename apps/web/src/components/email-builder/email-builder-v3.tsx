'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Type,
  Image as ImageIcon,
  MousePointerClick,
  Minus,
  Smartphone,
  Monitor,
  Trash2,
  Eye,
  Code,
  X,
  Plus,
  Settings2,
  Palette,
  Save,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { generateEmailHtml } from '@viziqo/shared';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import { Upload, Loader2 } from 'lucide-react';
import type { ImageUploadResponse } from '@/types/api';

export type EmailBlockType = 'text' | 'image' | 'button' | 'divider' | 'spacer';

export interface EmailBlock {
  id: string;
  type: EmailBlockType;
  content: {
    text?: string;
    imageUrl?: string;
    imageAlt?: string;
    buttonText?: string;
    buttonUrl?: string;
    buttonColor?: string;
    align?: 'left' | 'center' | 'right';
    height?: string;
    [key: string]: any;
  };
}

interface EmailBuilderV3Props {
  value?: EmailBlock[];
  onChange?: (blocks: EmailBlock[]) => void;
  subject?: string;
  onSaveTemplate?: (blocks: EmailBlock[], subject?: string) => void;
}

const BLOCK_TYPES = [
  { type: 'text' as EmailBlockType, label: 'Text', icon: Type, description: 'Add text content' },
  { type: 'image' as EmailBlockType, label: 'Image', icon: ImageIcon, description: 'Add an image' },
  { type: 'button' as EmailBlockType, label: 'Button', icon: MousePointerClick, description: 'Add a button' },
  { type: 'divider' as EmailBlockType, label: 'Divider', icon: Minus, description: 'Add a line' },
  { type: 'spacer' as EmailBlockType, label: 'Spacer', icon: Minus, description: 'Add space' },
];

export function EmailBuilderV3({ value = [], onChange, subject, onSaveTemplate }: EmailBuilderV3Props) {
  const [blocks, setBlocks] = useState<EmailBlock[]>(value);
  const [selectedBlock, setSelectedBlock] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [showPreview, setShowPreview] = useState(false);
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);

  useEffect(() => {
    if (value && value.length > 0) {
      setBlocks(value);
    }
  }, [value]);

  const updateBlocks = useCallback(
    (newBlocks: EmailBlock[]) => {
      setBlocks(newBlocks);
      onChange?.(newBlocks);
    },
    [onChange]
  );

  const addBlock = useCallback(
    (type: EmailBlockType) => {
      const newBlock: EmailBlock = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        type,
        content: getDefaultContent(type),
      };
      updateBlocks([...blocks, newBlock]);
      setSelectedBlock(newBlock.id);
    },
    [blocks, updateBlocks]
  );

  const deleteBlock = useCallback(
    (id: string) => {
      updateBlocks(blocks.filter((b) => b.id !== id));
      if (selectedBlock === id) setSelectedBlock(null);
    },
    [blocks, selectedBlock, updateBlocks]
  );

  const updateBlock = useCallback(
    (id: string, content: Partial<EmailBlock['content']>) => {
      updateBlocks(blocks.map((b) => (b.id === id ? { ...b, content: { ...b.content, ...content } } : b)));
    },
    [blocks, updateBlocks]
  );

  const selectedBlockData = blocks.find((b) => b.id === selectedBlock);

  // Uses shared @viziqo/shared package (DRY principle - single source of truth)
  const generateHtml = () => {
    return generateEmailHtml(blocks);
  };

  return (
    <div className="flex h-full bg-background">
      {/* Left Sidebar - Add Blocks */}
      <div className="w-64 border-r bg-card flex flex-col">
        <div className="p-4 border-b">
          <h3 className="font-semibold text-sm">Add Content</h3>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {BLOCK_TYPES.map((blockType) => {
            const Icon = blockType.icon;
            return (
              <button
                key={blockType.type}
                onClick={() => addBlock(blockType.type)}
                className="w-full flex items-center gap-3 p-3 rounded-lg border bg-background hover:bg-primary/5 hover:border-primary transition-all text-left group"
              >
                <div className="w-9 h-9 rounded-md bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <Icon className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm">{blockType.label}</div>
                  <div className="text-xs text-muted-foreground truncate">{blockType.description}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Actions */}
        <div className="p-3 border-t space-y-2">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => setShowPreview(true)}
          >
            <Eye className="w-4 h-4 mr-2" />
            Preview Email
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => setShowHtmlPreview(true)}
          >
            <Code className="w-4 h-4 mr-2" />
            View HTML
          </Button>
          {onSaveTemplate && blocks.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => {
                if (onSaveTemplate) {
                  onSaveTemplate(blocks, subject);
                }
              }}
            >
              <Save className="w-4 h-4 mr-2" />
              Save as Template
            </Button>
          )}
        </div>
      </div>

      {/* Center - Email Editor */}
      <div className="flex-1 flex flex-col">
        {/* Toolbar */}
        <div className="border-b bg-card px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant={previewMode === 'desktop' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setPreviewMode('desktop')}
            >
              <Monitor className="w-4 h-4 mr-2" />
              Desktop
            </Button>
            <Button
              variant={previewMode === 'mobile' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setPreviewMode('mobile')}
            >
              <Smartphone className="w-4 h-4 mr-2" />
              Mobile
            </Button>
          </div>
          <div className="text-sm text-muted-foreground">
            {blocks.length} {blocks.length === 1 ? 'block' : 'blocks'}
          </div>
        </div>

        {/* Canvas */}
        <div className="flex-1 overflow-auto bg-muted/30 p-6">
          <div
            className="mx-auto bg-white shadow-lg rounded-lg overflow-hidden"
            style={{ maxWidth: previewMode === 'desktop' ? '600px' : '375px' }}
          >
            {blocks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Plus className="w-8 h-8 text-primary" />
                </div>
                <h3 className="font-semibold mb-2">Start Building</h3>
                <p className="text-sm text-muted-foreground">
                  Add blocks from the left sidebar to create your email
                </p>
              </div>
            ) : (
              <div>
                {blocks.map((block, index) => (
                  <BlockEditor
                    key={block.id}
                    block={block}
                    isSelected={selectedBlock === block.id}
                    onSelect={() => setSelectedBlock(block.id)}
                    onDelete={() => deleteBlock(block.id)}
                    onUpdate={(content) => updateBlock(block.id, content)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Sidebar - Block Settings */}
      {selectedBlockData && (
        <div className="w-80 border-l bg-card flex flex-col">
          <div className="p-4 border-b flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-primary" />
              <h3 className="font-semibold text-sm capitalize">{selectedBlockData.type} Settings</h3>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setSelectedBlock(null)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <BlockSettings
              block={selectedBlockData}
              onUpdate={(content) => updateBlock(selectedBlockData.id, content)}
            />
          </div>
        </div>
      )}

      {/* Preview Modal */}
      <AnimatePresence>
        {showPreview && (
          <PreviewModal
            html={generateHtml()}
            onClose={() => setShowPreview(false)}
          />
        )}
      </AnimatePresence>

      {/* HTML Preview Modal */}
      <AnimatePresence>
        {showHtmlPreview && (
          <HtmlPreviewModal
            html={generateHtml()}
            onClose={() => setShowHtmlPreview(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Block Editor Component
function BlockEditor({
  block,
  isSelected,
  onSelect,
  onDelete,
  onUpdate,
}: {
  block: EmailBlock;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const align = block.content.align || 'left';

  return (
    <div
      className={cn(
        'relative border-2 transition-all cursor-pointer',
        isSelected ? 'border-primary bg-primary/5' : 'border-transparent hover:border-primary/30'
      )}
      onClick={onSelect}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Delete Button */}
      {(isHovered || isSelected) && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="absolute top-2 right-2 z-10 w-7 h-7 rounded-md bg-red-500 text-white flex items-center justify-center hover:bg-red-600 transition-colors shadow-lg"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}

      {/* Block Content */}
      <div className="p-6" style={{ textAlign: align }}>
        {block.type === 'text' && (
          <Textarea
            value={block.content.text || ''}
            onChange={(e) => onUpdate({ text: e.target.value })}
            placeholder="Enter your text here..."
            className="min-h-[100px] resize-none border-0 focus-visible:ring-0 p-0"
            style={{ textAlign: align }}
            onClick={(e) => e.stopPropagation()}
          />
        )}

        {block.type === 'image' && (
          <div onClick={(e) => e.stopPropagation()}>
            {block.content.imageUrl ? (
              <img
                src={block.content.imageUrl}
                alt={block.content.imageAlt || ''}
                className="max-w-full h-auto rounded"
              />
            ) : (
              <div className="border-2 border-dashed rounded-lg p-8 text-center">
                <ImageIcon className="w-12 h-12 mx-auto mb-3 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Click to add image URL in settings →</p>
              </div>
            )}
          </div>
        )}

        {block.type === 'button' && (
          <div>
            <button
              className="px-6 py-3 rounded-md font-semibold text-white transition-colors"
              style={{ backgroundColor: block.content.buttonColor || '#4F46E5' }}
            >
              {block.content.buttonText || 'Button Text'}
            </button>
          </div>
        )}

        {block.type === 'divider' && (
          <hr className="border-0 border-t border-gray-300 my-0" />
        )}

        {block.type === 'spacer' && (
          <div
            className="bg-muted/30 border border-dashed rounded"
            style={{ height: block.content.height || '40px' }}
          />
        )}
      </div>
    </div>
  );
}

// Block Settings Component
function BlockSettings({
  block,
  onUpdate,
}: {
  block: EmailBlock;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
}) {
  return (
    <div className="space-y-4">
      {/* Alignment */}
      <div>
        <label className="text-sm font-medium mb-2 block">Alignment</label>
        <div className="grid grid-cols-3 gap-2">
          {(['left', 'center', 'right'] as const).map((align) => (
            <Button
              key={align}
              variant={block.content.align === align ? 'default' : 'outline'}
              size="sm"
              onClick={() => onUpdate({ align })}
              className="capitalize"
            >
              {align}
            </Button>
          ))}
        </div>
      </div>

      {/* Text Block Settings */}
      {block.type === 'text' && (
        <div>
          <label className="text-sm font-medium mb-2 block">Text Content</label>
          <Textarea
            value={block.content.text || ''}
            onChange={(e) => onUpdate({ text: e.target.value })}
            placeholder="Enter your text..."
            className="min-h-[150px]"
          />
        </div>
      )}

      {/* Image Block Settings */}
      {block.type === 'image' && (
        <ImageBlockSettings block={block} onUpdate={onUpdate} />
      )}

      {/* Button Block Settings */}
      {block.type === 'button' && (
        <>
          <div>
            <label className="text-sm font-medium mb-2 block">Button Text</label>
            <Input
              value={block.content.buttonText || ''}
              onChange={(e) => onUpdate({ buttonText: e.target.value })}
              placeholder="Click Here"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Button URL</label>
            <Input
              value={block.content.buttonUrl || ''}
              onChange={(e) => onUpdate({ buttonUrl: e.target.value })}
              placeholder="https://example.com"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Button Color</label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={block.content.buttonColor || '#4F46E5'}
                onChange={(e) => onUpdate({ buttonColor: e.target.value })}
                className="w-20 h-10"
              />
              <Input
                value={block.content.buttonColor || '#4F46E5'}
                onChange={(e) => onUpdate({ buttonColor: e.target.value })}
                placeholder="#4F46E5"
              />
            </div>
          </div>
        </>
      )}

      {/* Spacer Block Settings */}
      {block.type === 'spacer' && (
        <div>
          <label className="text-sm font-medium mb-2 block">Height</label>
          <Input
            type="number"
            value={block.content.height?.replace('px', '') || '40'}
            onChange={(e) => onUpdate({ height: `${e.target.value}px` })}
            placeholder="40"
          />
          <p className="text-xs text-muted-foreground mt-1">Height in pixels</p>
        </div>
      )}
    </div>
  );
}

// Preview Modal
function PreviewModal({ html, onClose }: { html: string; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-card rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">Email Preview</h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="flex-1 overflow-auto bg-muted/30 p-6">
          <div className="mx-auto" style={{ maxWidth: '600px' }}>
            <iframe
              srcDoc={html}
              className="w-full bg-white rounded-lg shadow-lg"
              style={{ height: '600px', border: 'none' }}
              title="Email Preview"
            />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// HTML Preview Modal
function HtmlPreviewModal({ html, onClose }: { html: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(html);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-card rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-2">
            <Code className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">HTML Code</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={copyToClipboard}>
              {copied ? 'Copied!' : 'Copy'}
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <pre className="bg-muted p-4 rounded-lg text-sm overflow-x-auto">
            <code>{html}</code>
          </pre>
        </div>
      </motion.div>
    </motion.div>
  );
}

// Helper function
function getDefaultContent(type: EmailBlockType): EmailBlock['content'] {
  switch (type) {
    case 'text':
      return { text: 'Enter your text here...', align: 'left' };
    case 'image':
      return { imageUrl: '', imageAlt: '', align: 'center' };
    case 'button':
      return { buttonText: 'Click Here', buttonUrl: '#', buttonColor: '#4F46E5', align: 'center' };
    case 'divider':
      return { align: 'center' };
    case 'spacer':
      return { height: '40px', align: 'center' };
    default:
      return {};
  }
}

// Image Block Settings Component with Upload Support
function ImageBlockSettings({
  block,
  onUpdate,
}: {
  block: EmailBlock;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
}) {
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Invalid file type',
        description: 'Please select an image file',
        variant: 'destructive',
      });
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Image must be less than 5MB',
        variant: 'destructive',
      });
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('folder', 'campaigns');

      const workspaceId = workspace?.id;
      if (!workspaceId) {
        throw new Error('Workspace ID is required');
      }

      // Don't set Content-Type header - browser will set it automatically with boundary
      const response = await api.post<ImageUploadResponse>(`/uploads/image?workspaceId=${workspaceId}`, formData);

      onUpdate({ imageUrl: response.url });
      toast({
        title: 'Image uploaded',
        description: 'Image has been uploaded successfully',
      });
    } catch (error: any) {
      toast({
        title: 'Upload failed',
        description: error?.response?.data?.message || 'Failed to upload image',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <>
      <div>
        <label className="text-sm font-medium mb-2 block">Image</label>
        <div className="space-y-2">
          <div className="flex gap-2">
            <Input
              value={block.content.imageUrl || ''}
              onChange={(e) => onUpdate({ imageUrl: e.target.value })}
              placeholder="Image URL or upload below"
              className="flex-1"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
              id={`image-upload-${block.id}`}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Enter a URL or click upload to use S3 storage
          </p>
        </div>
      </div>
      <div>
        <label className="text-sm font-medium mb-2 block">Alt Text</label>
        <Input
          value={block.content.imageAlt || ''}
          onChange={(e) => onUpdate({ imageAlt: e.target.value })}
          placeholder="Image description"
        />
      </div>
    </>
  );
}

