'use client';

import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mail, MessageSquare, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmailPreview } from '@/components/shared/email-preview';
import { PhoneMockup } from '@/components/shared/phone-mockup';

interface MessagePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'email' | 'sms' | 'whatsapp';
  subject?: string;
  content: string;
}

/**
 * Message Preview Modal for Automation Actions
 * Reuses shared preview components for consistency
 */
export function MessagePreviewModal({ isOpen, onClose, type, subject, content }: MessagePreviewModalProps) {
  const getIcon = () => {
    switch (type) {
      case 'email':
        return <Mail className="w-5 h-5" />;
      case 'sms':
        return <MessageSquare className="w-5 h-5" />;
      case 'whatsapp':
        return <Send className="w-5 h-5" />;
    }
  };

  const getTitle = () => {
    switch (type) {
      case 'email':
        return 'Email Preview';
      case 'sms':
        return 'SMS Preview';
      case 'whatsapp':
        return 'WhatsApp Preview';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {getIcon()}
            {getTitle()}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-auto">
          {type === 'email' && (
            <EmailPreview html={content} subject={subject} showSubject={true} />
          )}

          {type === 'sms' && (
            <PhoneMockup type="sms" content={content} />
          )}

          {type === 'whatsapp' && (
            <PhoneMockup type="whatsapp" content={content} />
          )}
        </div>

        <div className="flex justify-end pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

