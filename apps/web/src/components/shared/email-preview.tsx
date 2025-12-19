'use client';

import React from 'react';

interface EmailPreviewProps {
  html: string;
  subject?: string;
  className?: string;
  height?: string;
  showSubject?: boolean;
}

/**
 * Shared Email Preview Component
 * Displays email HTML content in an iframe with optional subject line
 */
export function EmailPreview({ 
  html, 
  subject, 
  className = '', 
  height = '600px',
  showSubject = true 
}: EmailPreviewProps) {
  return (
    <div className={`space-y-4 ${className}`}>
      {/* Subject Line */}
      {showSubject && subject && (
        <div className="border-b pb-3">
          <p className="text-sm text-muted-foreground">Subject</p>
          <p className="font-medium">{subject}</p>
        </div>
      )}

      {/* Email Content */}
      <div className="border rounded-lg overflow-hidden bg-muted/30 p-6">
        <div className="mx-auto bg-white rounded-lg shadow-lg" style={{ maxWidth: '600px' }}>
          <iframe
            srcDoc={html}
            className="w-full bg-white"
            style={{ height, border: 'none' }}
            title="Email Preview"
            sandbox="allow-same-origin"
          />
        </div>
      </div>
    </div>
  );
}

