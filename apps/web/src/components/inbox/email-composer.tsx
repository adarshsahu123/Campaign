'use client';

import { useState, useRef } from 'react';
import { Send, Paperclip, X, Image as ImageIcon, FileText, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import type { UploadResponse } from '@/types/api';

interface Attachment {
  id: string;
  filename: string;
  size: number;
  mimeType: string;
  url: string;
}

interface EmailComposerProps {
  onSend: (content: string, attachmentIds: string[]) => Promise<void>;
  placeholder?: string;
  disabled?: boolean;
  workspaceId?: string;
}

export function EmailComposer({ onSend, placeholder = 'Type your message...', disabled, workspaceId }: EmailComposerProps) {
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);

    try {
      for (const file of Array.from(files)) {
        // Validate file size (10MB max)
        if (file.size > 10 * 1024 * 1024) {
          toast({
            title: 'File too large',
            description: `${file.name} exceeds 10MB limit`,
            variant: 'destructive',
          });
          continue;
        }

        // Create FormData
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', 'attachments');

        // Upload to S3
        const uploadUrl = workspaceId 
          ? `/uploads/file?workspaceId=${workspaceId}`
          : '/uploads/file';
        // Don't set Content-Type header - browser will set it automatically with boundary
        const response = await api.post<UploadResponse>(uploadUrl, formData);

        setAttachments((prev) => [
          ...prev,
          {
            id: response.id,
            filename: response.filename || response.originalName || '',
            size: response.size || 0,
            mimeType: response.mimeType || '',
            url: response.url,
          },
        ]);
      }

      toast({
        title: 'Files uploaded',
        description: `${files.length} file(s) attached successfully`,
      });
    } catch (error: any) {
      toast({
        title: 'Upload failed',
        description: error.message || 'Failed to upload file',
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

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((att) => att.id !== id));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <ImageIcon className="w-4 h-4" />;
    return <FileText className="w-4 h-4" />;
  };

  const handleSend = async () => {
    if (!content.trim() && attachments.length === 0) return;

    setIsSending(true);
    try {
      await onSend(content, attachments.map((att) => att.id));
      setContent('');
      setAttachments([]);
    } catch (error) {
      // Error handling is done in parent component
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Attachments Preview */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 p-2 bg-muted rounded-lg">
          {attachments.map((attachment) => (
            <Badge
              key={attachment.id}
              variant="secondary"
              className="flex items-center gap-2 px-2 py-1"
            >
              {getFileIcon(attachment.mimeType)}
              <span className="text-xs max-w-[150px] truncate">{attachment.filename}</span>
              <span className="text-xs text-muted-foreground">({formatFileSize(attachment.size)})</span>
              <button
                type="button"
                onClick={() => removeAttachment(attachment.id)}
                className="ml-1 hover:text-destructive"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Editor */}
      <div className="flex items-end gap-2">
        <div className="flex-1 space-y-2">
          <Textarea
            placeholder={placeholder}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleSend();
              }
            }}
            disabled={disabled || isSending}
            rows={4}
            className="resize-none"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileSelect}
            disabled={disabled || isUploading || isSending}
            className="hidden"
            id="file-upload"
          />
          <Button
            variant="ghost"
            size="icon"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isUploading || isSending}
            title="Attach files"
          >
            {isUploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Paperclip className="w-4 h-4" />
            )}
          </Button>
          {attachments.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {attachments.length} file{attachments.length > 1 ? 's' : ''} attached
            </span>
          )}
        </div>
        <Button
          onClick={handleSend}
          disabled={(!content.trim() && attachments.length === 0) || disabled || isSending}
          type="button"
        >
          {isSending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Send className="w-4 h-4 mr-2" />
              Send
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

