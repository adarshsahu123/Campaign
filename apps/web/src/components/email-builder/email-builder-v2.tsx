'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Layout,
  Type,
  Image as ImageIcon,
  MousePointerClick,
  Minus,
  Columns,
  Heading1,
  Heading2,
  Heading3,
  Link2,
  Video,
  FileText,
  Share2,
  Code,
  Palette,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Quote,
  Smartphone,
  Monitor,
  Tablet,
  Save,
  Eye,
  Download,
  Upload,
  X,
  ChevronDown,
  GripVertical,
  Copy,
  Trash2,
  MoveUp,
  MoveDown,
  Settings,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

export type EmailBlockType =
  | 'header'
  | 'text'
  | 'heading'
  | 'image'
  | 'button'
  | 'divider'
  | 'spacer'
  | 'social'
  | 'footer'
  | 'columns'
  | 'video'
  | 'html';

export interface EmailBlock {
  id: string;
  type: EmailBlockType;
  content: {
    // Text/Heading
    text?: string;
    heading?: string;
    headingLevel?: 1 | 2 | 3;
    
    // Image
    imageUrl?: string;
    imageAlt?: string;
    imageLink?: string;
    
    // Button
    buttonText?: string;
    buttonUrl?: string;
    buttonStyle?: 'primary' | 'secondary' | 'outline';
    buttonColor?: string;
    
    // Layout
    columns?: number;
    columnContent?: Array<{ blocks: EmailBlock[] }>;
    
    // Social
    socialLinks?: Array<{ platform: string; url: string }>;
    
    // HTML
    html?: string;
    
    // Styling
    backgroundColor?: string;
    textColor?: string;
    fontSize?: string;
    fontFamily?: string;
    align?: 'left' | 'center' | 'right' | 'justify';
    padding?: string;
    margin?: string;
    width?: string;
    height?: string;
    borderRadius?: string;
    borderColor?: string;
    borderWidth?: string;
    
    // Advanced
    [key: string]: any;
  };
}

interface EmailBuilderV2Props {
  value?: EmailBlock[];
  onChange?: (blocks: EmailBlock[]) => void;
  onSave?: (blocks: EmailBlock[]) => void;
}

// Pre-built Templates
const emailTemplates: Array<{
  id: string;
  name: string;
  preview: string;
  blocks: EmailBlock[];
}> = [
  {
    id: 'welcome',
    name: 'Welcome Email',
    preview: '/templates/welcome.jpg',
    blocks: [
      {
        id: '1',
        type: 'header',
        content: { text: 'Welcome!', align: 'center' as const, padding: '30px', backgroundColor: '#4F46E5' },
      },
      {
        id: '2',
        type: 'text',
        content: { text: 'Thank you for joining us!', align: 'center' as const, padding: '20px' },
      },
      {
        id: '3',
        type: 'button',
        content: { buttonText: 'Get Started', buttonUrl: '#', align: 'center' as const, padding: '20px' },
      },
    ],
  },
  {
    id: 'newsletter',
    name: 'Newsletter',
    preview: '/templates/newsletter.jpg',
    blocks: [
      {
        id: '1',
        type: 'header',
        content: { text: 'Monthly Newsletter', align: 'center' as const, padding: '30px' },
      },
      {
        id: '2',
        type: 'columns',
        content: {
          columns: 2,
          columnContent: [
            { blocks: [{ id: '2a', type: 'text', content: { text: 'Column 1' } }] },
            { blocks: [{ id: '2b', type: 'text', content: { text: 'Column 2' } }] },
          ],
        },
      },
    ],
  },
  {
    id: 'promotion',
    name: 'Promotion',
    preview: '/templates/promotion.jpg',
    blocks: [
      {
        id: '1',
        type: 'image',
        content: { imageUrl: '', align: 'center' as const, padding: '20px' },
      },
      {
        id: '2',
        type: 'heading',
        content: { heading: 'Special Offer!', headingLevel: 1, align: 'center' as const, padding: '20px' },
      },
      {
        id: '3',
        type: 'button',
        content: { buttonText: 'Shop Now', buttonUrl: '#', align: 'center' as const, padding: '20px' },
      },
    ],
  },
];

// Block Library with Categories
const blockLibrary = [
  {
    category: 'Layout',
    blocks: [
      { type: 'header' as EmailBlockType, label: 'Header', icon: Heading1, description: 'Email header section' },
      { type: 'footer' as EmailBlockType, label: 'Footer', icon: FileText, description: 'Email footer section' },
      { type: 'columns' as EmailBlockType, label: 'Columns', icon: Columns, description: 'Multi-column layout' },
      { type: 'divider' as EmailBlockType, label: 'Divider', icon: Minus, description: 'Horizontal divider line' },
      { type: 'spacer' as EmailBlockType, label: 'Spacer', icon: Minus, description: 'Add vertical spacing' },
    ],
  },
  {
    category: 'Content',
    blocks: [
      { type: 'heading' as EmailBlockType, label: 'Heading', icon: Heading2, description: 'Heading text' },
      { type: 'text' as EmailBlockType, label: 'Text', icon: Type, description: 'Rich text content' },
      { type: 'image' as EmailBlockType, label: 'Image', icon: ImageIcon, description: 'Image with link' },
      { type: 'button' as EmailBlockType, label: 'Button', icon: MousePointerClick, description: 'Call-to-action button' },
      { type: 'video' as EmailBlockType, label: 'Video', icon: Video, description: 'Embed video' },
      { type: 'html' as EmailBlockType, label: 'HTML', icon: Code, description: 'Custom HTML code' },
    ],
  },
  {
    category: 'Social',
    blocks: [
      { type: 'social' as EmailBlockType, label: 'Social Links', icon: Share2, description: 'Social media icons' },
    ],
  },
];

export function EmailBuilderV2({
  value = [],
  onChange,
  onSave,
}: EmailBuilderV2Props) {
  const [blocks, setBlocks] = useState<EmailBlock[]>(value.length > 0 ? value : []);
  const [selectedBlock, setSelectedBlock] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [activeTab, setActiveTab] = useState<'blocks' | 'templates' | 'styles'>('blocks');
  const [draggedBlock, setDraggedBlock] = useState<EmailBlockType | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync with value prop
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
    (type: EmailBlockType, insertAfter?: string) => {
      const newBlock: EmailBlock = createDefaultBlock(type);
      let newBlocks: EmailBlock[];

      if (insertAfter) {
        const index = blocks.findIndex((b) => b.id === insertAfter);
        newBlocks = [...blocks.slice(0, index + 1), newBlock, ...blocks.slice(index + 1)];
      } else {
        newBlocks = [...blocks, newBlock];
      }

      updateBlocks(newBlocks);
      setSelectedBlock(newBlock.id);
    },
    [blocks, updateBlocks]
  );

  const createDefaultBlock = (type: EmailBlockType): EmailBlock => {
    const baseBlock = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      type,
      content: {},
    };

    switch (type) {
      case 'header':
        return {
          ...baseBlock,
          content: {
            text: 'Your Header Text',
            align: 'center',
            padding: '30px 20px',
            backgroundColor: '#4F46E5',
            textColor: '#FFFFFF',
            fontSize: '24px',
          },
        };
      case 'heading':
        return {
          ...baseBlock,
          content: {
            heading: 'Heading Text',
            headingLevel: 2,
            align: 'left',
            padding: '20px',
            fontSize: '24px',
            textColor: '#1F2937',
          },
        };
      case 'text':
        return {
          ...baseBlock,
          content: {
            text: 'Start typing your content here...',
            align: 'left',
            padding: '20px',
            fontSize: '16px',
            textColor: '#374151',
          },
        };
      case 'image':
        return {
          ...baseBlock,
          content: {
            imageUrl: '',
            imageAlt: 'Image description',
            align: 'center',
            padding: '20px',
            width: '100%',
          },
        };
      case 'button':
        return {
          ...baseBlock,
          content: {
            buttonText: 'Click Here',
            buttonUrl: '#',
            buttonStyle: 'primary',
            buttonColor: '#4F46E5',
            align: 'center',
            padding: '20px',
          },
        };
      case 'columns':
        return {
          ...baseBlock,
          content: {
            columns: 2,
            columnContent: [
              { blocks: [{ id: baseBlock.id + '-1', type: 'text', content: { text: 'Column 1' } }] },
              { blocks: [{ id: baseBlock.id + '-2', type: 'text', content: { text: 'Column 2' } }] },
            ],
            padding: '20px',
          },
        };
      case 'social':
        return {
          ...baseBlock,
          content: {
            socialLinks: [
              { platform: 'facebook', url: 'https://facebook.com' },
              { platform: 'twitter', url: 'https://twitter.com' },
              { platform: 'linkedin', url: 'https://linkedin.com' },
            ],
            align: 'center',
            padding: '20px',
          },
        };
      case 'footer':
        return {
          ...baseBlock,
          content: {
            text: '© 2025 Your Company. All rights reserved.',
            align: 'center',
            padding: '30px 20px',
            backgroundColor: '#F3F4F6',
            textColor: '#6B7280',
            fontSize: '14px',
          },
        };
      case 'divider':
        return {
          ...baseBlock,
          content: {
            padding: '20px',
            borderColor: '#E5E7EB',
            borderWidth: '1px',
          },
        };
      case 'spacer':
        return {
          ...baseBlock,
          content: {
            height: '40px',
            padding: '0',
          },
        };
      case 'html':
        return {
          ...baseBlock,
          content: {
            html: '<p>Custom HTML content</p>',
            padding: '20px',
          },
        };
      default:
        return baseBlock;
    }
  };

  const deleteBlock = useCallback(
    (id: string) => {
      const newBlocks = blocks.filter((b) => b.id !== id);
      updateBlocks(newBlocks);
      if (selectedBlock === id) {
        setSelectedBlock(null);
      }
    },
    [blocks, selectedBlock, updateBlocks]
  );

  const updateBlock = useCallback(
    (id: string, content: Partial<EmailBlock['content']>) => {
      updateBlocks(
        blocks.map((b) => (b.id === id ? { ...b, content: { ...b.content, ...content } } : b))
      );
    },
    [blocks, updateBlocks]
  );

  const duplicateBlock = useCallback(
    (id: string) => {
      const block = blocks.find((b) => b.id === id);
      if (block) {
        const newBlock = {
          ...block,
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        };
        const index = blocks.findIndex((b) => b.id === id);
        const newBlocks = [...blocks.slice(0, index + 1), newBlock, ...blocks.slice(index + 1)];
        updateBlocks(newBlocks);
        setSelectedBlock(newBlock.id);
      }
    },
    [blocks, updateBlocks]
  );

  const moveBlock = useCallback(
    (fromIndex: number, toIndex: number) => {
      const newBlocks = [...blocks];
      const [moved] = newBlocks.splice(fromIndex, 1);
      newBlocks.splice(toIndex, 0, moved);
      updateBlocks(newBlocks);
    },
    [blocks, updateBlocks]
  );

  const loadTemplate = useCallback(
    (template: (typeof emailTemplates)[0]) => {
      const newBlocks = template.blocks.map((b) => ({
        ...b,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      })) as EmailBlock[];
      updateBlocks(newBlocks);
      setShowTemplates(false);
      setActiveTab('blocks');
    },
    [updateBlocks]
  );

  const selectedBlockData = blocks.find((b) => b.id === selectedBlock);

  const previewWidths = {
    desktop: '100%',
    tablet: '768px',
    mobile: '375px',
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Top Toolbar */}
      <div className="flex items-center justify-between p-4 border-b bg-card">
        <div className="flex items-center gap-2">
          <Button
            variant={previewMode === 'desktop' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPreviewMode('desktop')}
          >
            <Monitor className="w-4 h-4 mr-2" />
            Desktop
          </Button>
          <Button
            variant={previewMode === 'tablet' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPreviewMode('tablet')}
          >
            <Tablet className="w-4 h-4 mr-2" />
            Tablet
          </Button>
          <Button
            variant={previewMode === 'mobile' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPreviewMode('mobile')}
          >
            <Smartphone className="w-4 h-4 mr-2" />
            Mobile
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowTemplates(true)}>
            <Sparkles className="w-4 h-4 mr-2" />
            Templates
          </Button>
          <Button variant="outline" size="sm">
            <Eye className="w-4 h-4 mr-2" />
            Preview
          </Button>
          {onSave && (
            <Button size="sm" onClick={() => onSave(blocks)}>
              <Save className="w-4 h-4 mr-2" />
              Save Template
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar - Block Library */}
        <div className="w-72 border-r bg-card overflow-y-auto">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="h-full flex flex-col">
            <TabsList className="w-full rounded-none border-b">
              <TabsTrigger value="blocks" className="flex-1">Blocks</TabsTrigger>
              <TabsTrigger value="templates" className="flex-1">Templates</TabsTrigger>
              <TabsTrigger value="styles" className="flex-1">Styles</TabsTrigger>
            </TabsList>

            <TabsContent value="blocks" className="flex-1 overflow-y-auto p-4 space-y-4 m-0">
              {blockLibrary.map((category) => (
                <div key={category.category} className="space-y-2">
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {category.category}
                  </h3>
                  <div className="space-y-1">
                    {category.blocks.map((block) => {
                      const Icon = block.icon;
                      return (
                        <motion.button
                          key={block.type}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          draggable
                          onDragStart={() => setDraggedBlock(block.type)}
                          onDragEnd={() => setDraggedBlock(null)}
                          onClick={() => addBlock(block.type)}
                          className="w-full flex items-center gap-3 p-3 rounded-lg border border-border bg-background hover:bg-muted hover:border-primary/50 transition-all text-left group"
                        >
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                            <Icon className="w-5 h-5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm">{block.label}</div>
                            <div className="text-xs text-muted-foreground truncate">{block.description}</div>
                          </div>
                          <GripVertical className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="templates" className="flex-1 overflow-y-auto p-4 space-y-4 m-0">
              <div className="grid grid-cols-1 gap-3">
                {emailTemplates.map((template) => (
                  <motion.div
                    key={template.id}
                    whileHover={{ scale: 1.02 }}
                    onClick={() => loadTemplate(template)}
                    className="p-3 border rounded-lg cursor-pointer hover:border-primary hover:bg-muted/50 transition-all"
                  >
                    <div className="aspect-video bg-muted rounded mb-2 flex items-center justify-center">
                      <Layout className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <div className="font-medium text-sm">{template.name}</div>
                  </motion.div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="styles" className="flex-1 overflow-y-auto p-4 space-y-4 m-0">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Theme Colors</label>
                  <div className="grid grid-cols-4 gap-2">
                    {['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'].map((color) => (
                      <button
                        key={color}
                        className="w-full h-10 rounded border-2 border-border hover:border-primary transition-colors"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Font Family</label>
                  <select className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm">
                    <option>Arial</option>
                    <option>Helvetica</option>
                    <option>Georgia</option>
                    <option>Times New Roman</option>
                  </select>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Center - Email Canvas */}
        <div className="flex-1 overflow-auto bg-muted/30 p-8" ref={containerRef}>
          <div className="mx-auto" style={{ maxWidth: previewWidths[previewMode] }}>
            <div className="bg-white rounded-lg shadow-xl min-h-[600px]">
              {blocks.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-[600px] text-center p-8">
                  <Layout className="w-16 h-16 text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Start Building Your Email</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Drag blocks from the sidebar or choose a template to get started
                  </p>
                  <Button onClick={() => setActiveTab('templates')} variant="outline">
                    <Sparkles className="w-4 h-4 mr-2" />
                    Browse Templates
                  </Button>
                </div>
              ) : (
                <div className="space-y-0">
                  {blocks.map((block, index) => (
                    <EmailBlockEditor
                      key={block.id}
                      block={block}
                      index={index}
                      isSelected={selectedBlock === block.id}
                      onSelect={() => setSelectedBlock(block.id)}
                      onDelete={() => deleteBlock(block.id)}
                      onDuplicate={() => duplicateBlock(block.id)}
                      onUpdate={(content) => updateBlock(block.id, content)}
                      onMoveUp={index > 0 ? () => moveBlock(index, index - 1) : undefined}
                      onMoveDown={index < blocks.length - 1 ? () => moveBlock(index, index + 1) : undefined}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar - Properties Panel */}
        <div className="w-80 border-l bg-card overflow-y-auto">
          {selectedBlockData ? (
            <BlockPropertiesPanel block={selectedBlockData} onUpdate={(content) => updateBlock(selectedBlockData.id, content)} />
          ) : (
            <div className="p-6 text-center text-muted-foreground">
              <Settings className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="text-sm">Select a block to edit its properties</p>
            </div>
          )}
        </div>
      </div>

      {/* Template Modal */}
      <AnimatePresence>
        {showTemplates && (
          <TemplateModal
            templates={emailTemplates}
            onSelect={loadTemplate}
            onClose={() => setShowTemplates(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Block Editor Component
function EmailBlockEditor({
  block,
  index,
  isSelected,
  onSelect,
  onDelete,
  onDuplicate,
  onUpdate,
  onMoveUp,
  onMoveDown,
}: {
  block: EmailBlock;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        'group relative border-2 border-dashed transition-all',
        isSelected ? 'border-primary bg-primary/5' : 'border-transparent hover:border-primary/50'
      )}
      onClick={onSelect}
    >
      {/* Block Toolbar - Appears on hover/select */}
      {(isHovered || isSelected) && (
        <div className="absolute -top-10 left-0 right-0 flex items-center justify-center gap-1 z-10">
          <div className="flex items-center gap-1 bg-primary text-primary-foreground rounded-lg px-2 py-1 shadow-lg">
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-primary-foreground hover:bg-primary-foreground/20"
              onClick={(e) => {
                e.stopPropagation();
                onMoveUp?.();
              }}
              disabled={!onMoveUp}
            >
              <MoveUp className="w-3 h-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-primary-foreground hover:bg-primary-foreground/20"
              onClick={(e) => {
                e.stopPropagation();
                onMoveDown?.();
              }}
              disabled={!onMoveDown}
            >
              <MoveDown className="w-3 h-3" />
            </Button>
            <div className="w-px h-4 bg-primary-foreground/30 mx-1" />
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-primary-foreground hover:bg-primary-foreground/20"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate();
              }}
            >
              <Copy className="w-3 h-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-primary-foreground hover:bg-primary-foreground/20"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
      )}

      {/* Block Content */}
      <div className="p-2">
        {block.type === 'header' && <HeaderBlock block={block} onUpdate={onUpdate} />}
        {block.type === 'heading' && <HeadingBlock block={block} onUpdate={onUpdate} />}
        {block.type === 'text' && <TextBlock block={block} onUpdate={onUpdate} />}
        {block.type === 'image' && <ImageBlock block={block} onUpdate={onUpdate} />}
        {block.type === 'button' && <ButtonBlock block={block} onUpdate={onUpdate} />}
        {block.type === 'columns' && <ColumnsBlock block={block} onUpdate={onUpdate} />}
        {block.type === 'divider' && <DividerBlock block={block} />}
        {block.type === 'spacer' && <SpacerBlock block={block} onUpdate={onUpdate} />}
        {block.type === 'social' && <SocialBlock block={block} onUpdate={onUpdate} />}
        {block.type === 'footer' && <FooterBlock block={block} onUpdate={onUpdate} />}
        {block.type === 'html' && <HtmlBlock block={block} onUpdate={onUpdate} />}
      </div>
    </motion.div>
  );
}

// Block Type Components
function HeaderBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  return (
    <div
      style={{
        backgroundColor: block.content.backgroundColor || '#4F46E5',
        color: block.content.textColor || '#FFFFFF',
        padding: block.content.padding || '30px 20px',
        textAlign: block.content.align || 'center',
      }}
    >
      <input
        type="text"
        value={block.content.text || ''}
        onChange={(e) => onUpdate({ text: e.target.value })}
        className="w-full bg-transparent border-none outline-none text-2xl font-bold text-center"
        style={{ color: block.content.textColor || '#FFFFFF' }}
        placeholder="Header Text"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

function HeadingBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  const HeadingTag = `h${block.content.headingLevel || 2}` as 'h1' | 'h2' | 'h3';
  return (
    <div style={{ padding: block.content.padding || '20px', textAlign: block.content.align || 'left' }}>
      <HeadingTag
        style={{
          fontSize: block.content.fontSize || '24px',
          color: block.content.textColor || '#1F2937',
          margin: 0,
        }}
        contentEditable
        suppressContentEditableWarning
        onBlur={(e) => onUpdate({ heading: e.currentTarget.textContent || '' })}
        onClick={(e) => e.stopPropagation()}
      >
        {block.content.heading || 'Heading Text'}
      </HeadingTag>
    </div>
  );
}

function TextBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  return (
    <div style={{ padding: block.content.padding || '20px', textAlign: block.content.align || 'left' }}>
      <textarea
        value={block.content.text || ''}
        onChange={(e) => onUpdate({ text: e.target.value })}
        className="w-full min-h-[120px] p-3 border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary"
        style={{
          fontSize: block.content.fontSize || '16px',
          color: block.content.textColor || '#374151',
        }}
        placeholder="Start typing your content here..."
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

function ImageBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  return (
    <div style={{ padding: block.content.padding || '20px', textAlign: block.content.align || 'center' }}>
      <div className="space-y-2">
        <Input
          value={block.content.imageUrl || ''}
          onChange={(e) => onUpdate({ imageUrl: e.target.value })}
          placeholder="Image URL"
          onClick={(e) => e.stopPropagation()}
        />
        {block.content.imageUrl ? (
          <img
            src={block.content.imageUrl}
            alt={block.content.imageAlt || ''}
            className="w-full h-auto rounded-lg border"
            style={{ maxWidth: block.content.width || '100%' }}
          />
        ) : (
          <div className="w-full h-48 border-2 border-dashed rounded-lg flex items-center justify-center bg-muted">
            <ImageIcon className="w-12 h-12 text-muted-foreground" />
          </div>
        )}
      </div>
    </div>
  );
}

function ButtonBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  const buttonStyle = {
    primary: { bg: block.content.buttonColor || '#4F46E5', text: '#FFFFFF' },
    secondary: { bg: '#6B7280', text: '#FFFFFF' },
    outline: { bg: 'transparent', text: block.content.buttonColor || '#4F46E5', border: `2px solid ${block.content.buttonColor || '#4F46E5'}` },
  }[block.content.buttonStyle || 'primary'];

  return (
    <div style={{ padding: block.content.padding || '20px', textAlign: block.content.align || 'center' }}>
      <div className="space-y-2">
        <Input
          value={block.content.buttonText || ''}
          onChange={(e) => onUpdate({ buttonText: e.target.value })}
          placeholder="Button Text"
          onClick={(e) => e.stopPropagation()}
        />
        <Input
          value={block.content.buttonUrl || ''}
          onChange={(e) => onUpdate({ buttonUrl: e.target.value })}
          placeholder="Button URL"
          onClick={(e) => e.stopPropagation()}
        />
        <div className="flex justify-center">
          <button
            style={{
              backgroundColor: buttonStyle.bg,
              color: buttonStyle.text,
              border: buttonStyle.border,
              padding: '12px 24px',
              borderRadius: '6px',
              fontSize: '16px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            {block.content.buttonText || 'Button'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ColumnsBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  const columns = block.content.columns || 2;
  return (
    <div style={{ padding: block.content.padding || '20px' }}>
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {Array.from({ length: columns }).map((_, i) => (
          <div key={i} className="border border-dashed border-muted-foreground/30 rounded p-4 min-h-[100px]">
            <p className="text-xs text-muted-foreground mb-2">Column {i + 1}</p>
            {(block.content.columnContent?.[i]?.blocks || []).map((colBlock) => (
              <div key={colBlock.id} className="text-sm">{colBlock.content.text || 'Column content'}</div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function DividerBlock({ block }: { block: EmailBlock }) {
  return (
    <div style={{ padding: block.content.padding || '20px' }}>
      <hr
        style={{
          borderColor: block.content.borderColor || '#E5E7EB',
          borderWidth: block.content.borderWidth || '1px',
          borderStyle: 'solid',
          margin: 0,
        }}
      />
    </div>
  );
}

function SpacerBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  return (
    <div className="space-y-2">
      <Input
        type="number"
        value={block.content.height?.replace('px', '') || '40'}
        onChange={(e) => onUpdate({ height: `${e.target.value}px` })}
        placeholder="Height (px)"
        onClick={(e) => e.stopPropagation()}
        className="w-32"
      />
      <div style={{ height: block.content.height || '40px' }} className="bg-muted/50 border border-dashed" />
    </div>
  );
}

function SocialBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  return (
    <div style={{ padding: block.content.padding || '20px', textAlign: block.content.align || 'center' }}>
      <div className="flex items-center justify-center gap-4">
        {['facebook', 'twitter', 'linkedin', 'instagram'].map((platform) => (
          <div
            key={platform}
            className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center cursor-pointer hover:bg-primary/20 transition-colors"
          >
            <Share2 className="w-5 h-5 text-primary" />
          </div>
        ))}
      </div>
    </div>
  );
}

function FooterBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  return (
    <div
      style={{
        backgroundColor: block.content.backgroundColor || '#F3F4F6',
        color: block.content.textColor || '#6B7280',
        padding: block.content.padding || '30px 20px',
        textAlign: block.content.align || 'center',
        fontSize: block.content.fontSize || '14px',
      }}
    >
      <input
        type="text"
        value={block.content.text || ''}
        onChange={(e) => onUpdate({ text: e.target.value })}
        className="w-full bg-transparent border-none outline-none text-center"
        style={{ color: block.content.textColor || '#6B7280' }}
        placeholder="Footer text"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

function HtmlBlock({ block, onUpdate }: { block: EmailBlock; onUpdate: (content: Partial<EmailBlock['content']>) => void }) {
  return (
    <div style={{ padding: block.content.padding || '20px' }}>
      <textarea
        value={block.content.html || ''}
        onChange={(e) => onUpdate({ html: e.target.value })}
        className="w-full min-h-[200px] p-3 border rounded-lg font-mono text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary"
        placeholder="Enter HTML code..."
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

// Properties Panel
function BlockPropertiesPanel({
  block,
  onUpdate,
}: {
  block: EmailBlock;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
}) {
  return (
    <div className="p-4 space-y-6">
      <div>
        <h3 className="font-semibold mb-4 capitalize">{block.type} Settings</h3>
      </div>

      {/* Common Properties */}
      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium mb-2 block">Alignment</label>
          <div className="flex gap-2">
            {(['left', 'center', 'right'] as const).map((align) => (
              <Button
                key={align}
                variant={block.content.align === align ? 'default' : 'outline'}
                size="sm"
                onClick={() => onUpdate({ align })}
                className="flex-1"
              >
                {align === 'left' && <AlignLeft className="w-4 h-4" />}
                {align === 'center' && <AlignCenter className="w-4 h-4" />}
                {align === 'right' && <AlignRight className="w-4 h-4" />}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Padding</label>
          <Input
            value={block.content.padding || '20px'}
            onChange={(e) => onUpdate({ padding: e.target.value })}
            placeholder="20px or 20px 10px"
          />
        </div>

        <div>
          <label className="text-sm font-medium mb-2 block">Background Color</label>
          <div className="flex gap-2">
            <Input
              type="color"
              value={block.content.backgroundColor || '#FFFFFF'}
              onChange={(e) => onUpdate({ backgroundColor: e.target.value })}
              className="w-16 h-10"
            />
            <Input
              value={block.content.backgroundColor || '#FFFFFF'}
              onChange={(e) => onUpdate({ backgroundColor: e.target.value })}
              placeholder="#FFFFFF"
            />
          </div>
        </div>

        {block.type === 'text' || block.type === 'heading' ? (
          <>
            <div>
              <label className="text-sm font-medium mb-2 block">Text Color</label>
              <div className="flex gap-2">
                <Input
                  type="color"
                  value={block.content.textColor || '#000000'}
                  onChange={(e) => onUpdate({ textColor: e.target.value })}
                  className="w-16 h-10"
                />
                <Input
                  value={block.content.textColor || '#000000'}
                  onChange={(e) => onUpdate({ textColor: e.target.value })}
                  placeholder="#000000"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Font Size</label>
              <Input
                value={block.content.fontSize || '16px'}
                onChange={(e) => onUpdate({ fontSize: e.target.value })}
                placeholder="16px"
              />
            </div>
          </>
        ) : null}

        {block.type === 'button' ? (
          <>
            <div>
              <label className="text-sm font-medium mb-2 block">Button Style</label>
              <select
                value={block.content.buttonStyle || 'primary'}
                onChange={(e) => onUpdate({ buttonStyle: e.target.value as any })}
                className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
                <option value="outline">Outline</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Button Color</label>
              <div className="flex gap-2">
                <Input
                  type="color"
                  value={block.content.buttonColor || '#4F46E5'}
                  onChange={(e) => onUpdate({ buttonColor: e.target.value })}
                  className="w-16 h-10"
                />
                <Input
                  value={block.content.buttonColor || '#4F46E5'}
                  onChange={(e) => onUpdate({ buttonColor: e.target.value })}
                  placeholder="#4F46E5"
                />
              </div>
            </div>
          </>
        ) : null}

        {block.type === 'image' ? (
          <div>
            <label className="text-sm font-medium mb-2 block">Width</label>
            <Input
              value={block.content.width || '100%'}
              onChange={(e) => onUpdate({ width: e.target.value })}
              placeholder="100% or 600px"
            />
          </div>
        ) : null}

        {block.type === 'columns' ? (
          <div>
            <label className="text-sm font-medium mb-2 block">Number of Columns</label>
            <select
              value={block.content.columns || 2}
              onChange={(e) => onUpdate({ columns: parseInt(e.target.value) })}
              className="w-full h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="2">2 Columns</option>
              <option value="3">3 Columns</option>
              <option value="4">4 Columns</option>
            </select>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// Template Modal
function TemplateModal({
  templates,
  onSelect,
  onClose,
}: {
  templates: (typeof emailTemplates);
  onSelect: (template: (typeof emailTemplates)[0]) => void;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-card rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-2xl font-bold">Email Templates</h2>
            <p className="text-sm text-muted-foreground">Choose a template to get started</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((template) => (
              <motion.div
                key={template.id}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onSelect(template)}
                className="p-4 border rounded-lg cursor-pointer hover:border-primary hover:bg-muted/50 transition-all"
              >
                <div className="aspect-video bg-muted rounded mb-3 flex items-center justify-center">
                  <Layout className="w-12 h-12 text-muted-foreground" />
                </div>
                <div className="font-medium">{template.name}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

