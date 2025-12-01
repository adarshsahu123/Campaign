'use client';

import { useState, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  GripVertical,
  Trash2,
  Plus,
  Type,
  Image as ImageIcon,
  MousePointerClick,
  Minus,
  Smartphone,
  Monitor,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type EmailBlockType = 'text' | 'image' | 'button' | 'divider' | 'spacer';

export interface EmailBlock {
  id: string;
  type: EmailBlockType;
  content: {
    text?: string;
    imageUrl?: string;
    buttonText?: string;
    buttonUrl?: string;
    align?: 'left' | 'center' | 'right';
    width?: string;
    height?: string;
    backgroundColor?: string;
    padding?: string;
    [key: string]: any;
  };
}

interface EmailBuilderProps {
  value?: EmailBlock[];
  onChange?: (blocks: EmailBlock[]) => void;
  onSave?: (blocks: EmailBlock[]) => void;
  previewMode?: 'desktop' | 'mobile';
}

const defaultBlocks: EmailBlock[] = [
  {
    id: '1',
    type: 'text',
    content: {
      text: 'Welcome to our newsletter!',
      align: 'center',
      padding: '20px',
    },
  },
];

export function EmailBuilder({
  value = defaultBlocks,
  onChange,
  onSave,
  previewMode: initialPreviewMode = 'desktop',
}: EmailBuilderProps) {
  const [blocks, setBlocks] = useState<EmailBlock[]>(value || defaultBlocks);
  const [selectedBlock, setSelectedBlock] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>(initialPreviewMode);
  const [showVariables, setShowVariables] = useState(false);

  // Sync blocks with value prop when it changes (but avoid infinite loops)
  useEffect(() => {
    if (value && Array.isArray(value) && value.length > 0) {
      // Only update if blocks are actually different
      const currentIds = blocks.map(b => b.id).sort().join(',');
      const newIds = value.map(b => b.id).sort().join(',');
      if (currentIds !== newIds) {
        setBlocks(value);
      }
    } else if ((!value || (Array.isArray(value) && value.length === 0)) && blocks.length === 0) {
      // Only initialize with default if we have no blocks
      setBlocks(defaultBlocks);
    }
  }, [value]); // Removed onChange to avoid infinite loop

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
        id: Date.now().toString(),
        type,
        content: {
          ...(type === 'text' && { text: 'New text block', align: 'left', padding: '20px' }),
          ...(type === 'image' && { imageUrl: '', align: 'center', padding: '20px' }),
          ...(type === 'button' && {
            buttonText: 'Click Here',
            buttonUrl: '#',
            align: 'center',
            padding: '20px',
          }),
          ...(type === 'divider' && { padding: '20px' }),
          ...(type === 'spacer' && { height: '40px' }),
        },
      };
      updateBlocks([...blocks, newBlock]);
      setSelectedBlock(newBlock.id);
    },
    [blocks, updateBlocks]
  );

  const deleteBlock = useCallback(
    (id: string) => {
      updateBlocks(blocks.filter((b) => b.id !== id));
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

  const moveBlock = useCallback(
    (fromIndex: number, toIndex: number) => {
      const newBlocks = [...blocks];
      const [moved] = newBlocks.splice(fromIndex, 1);
      newBlocks.splice(toIndex, 0, moved);
      updateBlocks(newBlocks);
    },
    [blocks, updateBlocks]
  );

  const selectedBlockData = blocks.find((b) => b.id === selectedBlock);

  const variables = [
    { name: 'firstName', label: 'First Name', example: 'John' },
    { name: 'lastName', label: 'Last Name', example: 'Doe' },
    { name: 'email', label: 'Email', example: 'john@example.com' },
    { name: 'company', label: 'Company', example: 'Acme Inc' },
  ];

  const insertVariable = (variable: string) => {
    if (selectedBlockData && selectedBlockData.type === 'text') {
      const currentText = selectedBlockData.content.text || '';
      const cursorPos = 0; // In a real implementation, track cursor position
      const newText =
        currentText.slice(0, cursorPos) + `{{${variable}}}` + currentText.slice(cursorPos);
      updateBlock(selectedBlockData.id, { text: newText });
    }
  };

  return (
    <div className="flex gap-4 h-full" style={{ minHeight: '600px' }}>
      {/* Sidebar - Block Library */}
      <Card className="w-64 flex-shrink-0 overflow-y-auto">
        <CardHeader>
          <CardTitle className="text-sm">Blocks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => addBlock('text')}
          >
            <Type className="w-4 h-4 mr-2" />
            Text
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => addBlock('image')}
          >
            <ImageIcon className="w-4 h-4 mr-2" />
            Image
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => addBlock('button')}
          >
            <MousePointerClick className="w-4 h-4 mr-2" />
            Button
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => addBlock('divider')}
          >
            <Minus className="w-4 h-4 mr-2" />
            Divider
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={() => addBlock('spacer')}
          >
            <Minus className="w-4 h-4 mr-2" />
            Spacer
          </Button>
        </CardContent>

        {/* Variables */}
        <CardHeader>
          <CardTitle className="text-sm">Variables</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {variables.map((variable) => (
            <Button
              key={variable.name}
              variant="ghost"
              size="sm"
              className="w-full justify-start text-xs"
              onClick={() => insertVariable(variable.name)}
            >
              {variable.label}
            </Button>
          ))}
        </CardContent>
      </Card>

      {/* Main Editor */}
      <div className="flex-1 flex flex-col">
        {/* Toolbar */}
        <div className="flex items-center justify-between mb-4">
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
              variant={previewMode === 'mobile' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPreviewMode('mobile')}
            >
              <Smartphone className="w-4 h-4 mr-2" />
              Mobile
            </Button>
          </div>
          {onSave && (
            <Button onClick={() => onSave(blocks)} size="sm">
              Save Template
            </Button>
          )}
        </div>

        {/* Email Preview */}
        <Card className="flex-1 overflow-auto">
          <CardContent className="p-4">
            <div
              className={cn(
                'bg-white mx-auto rounded-lg border',
                previewMode === 'desktop' ? 'max-w-2xl' : 'max-w-sm',
                'min-h-[500px]'
              )}
            >
              {blocks.length === 0 ? (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  <div className="text-center">
                    <p className="mb-2">No blocks yet</p>
                    <p className="text-sm">Add blocks from the sidebar to get started</p>
                  </div>
                </div>
              ) : (
                blocks.map((block, index) => (
                  <EmailBlockEditor
                    key={block.id}
                    block={block}
                    isSelected={selectedBlock === block.id}
                    onSelect={() => setSelectedBlock(block.id)}
                    onDelete={() => deleteBlock(block.id)}
                    onUpdate={(content) => updateBlock(block.id, content)}
                    onMoveUp={index > 0 ? () => moveBlock(index, index - 1) : undefined}
                    onMoveDown={index < blocks.length - 1 ? () => moveBlock(index, index + 1) : undefined}
                  />
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Properties Panel */}
      {selectedBlockData && (
        <Card className="w-80 flex-shrink-0">
          <CardHeader>
            <CardTitle className="text-sm">Block Properties</CardTitle>
          </CardHeader>
          <CardContent>
            <BlockPropertiesEditor
              block={selectedBlockData}
              onUpdate={(content) => updateBlock(selectedBlockData.id, content)}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Individual Block Editor Component
function EmailBlockEditor({
  block,
  isSelected,
  onSelect,
  onDelete,
  onUpdate,
  onMoveUp,
  onMoveDown,
}: {
  block: EmailBlock;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'group relative border-2 border-dashed transition-all',
        isSelected ? 'border-primary bg-primary/5' : 'border-transparent hover:border-muted'
      )}
      onClick={onSelect}
    >
      <div className="flex items-start gap-2 p-3">
        <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={(e) => {
              e.stopPropagation();
              onMoveUp?.();
            }}
            disabled={!onMoveUp}
          >
            ↑
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={(e) => {
              e.stopPropagation();
              onMoveDown?.();
            }}
            disabled={!onMoveDown}
          >
            ↓
          </Button>
        </div>
        <GripVertical className="w-4 h-4 text-muted-foreground cursor-move mt-1" />
        <div className="flex-1">
          {block.type === 'text' && (
            <TextBlock block={block} onUpdate={onUpdate} />
          )}
          {block.type === 'image' && (
            <ImageBlock block={block} onUpdate={onUpdate} />
          )}
          {block.type === 'button' && (
            <ButtonBlock block={block} onUpdate={onUpdate} />
          )}
          {block.type === 'divider' && <DividerBlock />}
          {block.type === 'spacer' && <SpacerBlock block={block} onUpdate={onUpdate} />}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-destructive"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </motion.div>
  );
}

// Block Type Components
function TextBlock({
  block,
  onUpdate,
}: {
  block: EmailBlock;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
}) {
  return (
    <div>
      <textarea
        value={block.content.text || ''}
        onChange={(e) => onUpdate({ text: e.target.value })}
        className="w-full min-h-[100px] p-4 border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary"
        placeholder="Enter your text here..."
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

function ImageBlock({
  block,
  onUpdate,
}: {
  block: EmailBlock;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
}) {
  return (
    <div className="space-y-2">
      <Input
        value={block.content.imageUrl || ''}
        onChange={(e) => onUpdate({ imageUrl: e.target.value })}
        placeholder="Image URL"
        onClick={(e) => e.stopPropagation()}
      />
      {block.content.imageUrl && (
        <img
          src={block.content.imageUrl}
          alt="Preview"
          className="w-full h-auto rounded-lg border"
        />
      )}
    </div>
  );
}

function ButtonBlock({
  block,
  onUpdate,
}: {
  block: EmailBlock;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
}) {
  return (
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
        <Button>{block.content.buttonText || 'Button'}</Button>
      </div>
    </div>
  );
}

function DividerBlock() {
  return <hr className="border-t border-border my-4" />;
}

function SpacerBlock({
  block,
  onUpdate,
}: {
  block: EmailBlock;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
}) {
  return (
    <div className="space-y-2">
      <Input
        type="number"
        value={block.content.height?.replace('px', '') || '40'}
        onChange={(e) => onUpdate({ height: `${e.target.value}px` })}
        placeholder="Height (px)"
        onClick={(e) => e.stopPropagation()}
      />
      <div style={{ height: block.content.height || '40px' }} className="bg-muted/50" />
    </div>
  );
}

// Properties Editor
function BlockPropertiesEditor({
  block,
  onUpdate,
}: {
  block: EmailBlock;
  onUpdate: (content: Partial<EmailBlock['content']>) => void;
}) {
  return (
    <div className="space-y-4">
      {block.type === 'text' && (
        <>
          <div>
            <label className="text-sm font-medium mb-2 block">Alignment</label>
            <div className="flex gap-2">
              {(['left', 'center', 'right'] as const).map((align) => (
                <Button
                  key={align}
                  variant={block.content.align === align ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => onUpdate({ align })}
                >
                  {align}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Padding</label>
            <Input
              value={block.content.padding || '20px'}
              onChange={(e) => onUpdate({ padding: e.target.value })}
            />
          </div>
        </>
      )}

      {block.type === 'button' && (
        <>
          <div>
            <label className="text-sm font-medium mb-2 block">Alignment</label>
            <div className="flex gap-2">
              {(['left', 'center', 'right'] as const).map((align) => (
                <Button
                  key={align}
                  variant={block.content.align === align ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => onUpdate({ align })}
                >
                  {align}
                </Button>
              ))}
            </div>
          </div>
        </>
      )}

      {block.type === 'image' && (
        <>
          <div>
            <label className="text-sm font-medium mb-2 block">Alignment</label>
            <div className="flex gap-2">
              {(['left', 'center', 'right'] as const).map((align) => (
                <Button
                  key={align}
                  variant={block.content.align === align ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => onUpdate({ align })}
                >
                  {align}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Width</label>
            <Input
              value={block.content.width || '100%'}
              onChange={(e) => onUpdate({ width: e.target.value })}
            />
          </div>
        </>
      )}
    </div>
  );
}

