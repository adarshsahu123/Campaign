'use client';

import { useState } from 'react';
import { X, Plus, Trash2, Send, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface SendTestEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (emails: string[]) => Promise<{ success: boolean; results: Array<{ email: string; status: string; error?: string }> }>;
}

export function SendTestEmailModal({ isOpen, onClose, onSend }: SendTestEmailModalProps) {
  const [emails, setEmails] = useState<string[]>(['']);
  const [isSending, setIsSending] = useState(false);
  const [sendResults, setSendResults] = useState<Array<{ email: string; status: string; error?: string }> | null>(null);

  if (!isOpen) return null;

  const addEmailField = () => {
    if (emails.length < 10) {
      setEmails([...emails, '']);
    }
  };

  const removeEmailField = (index: number) => {
    const newEmails = emails.filter((_, i) => i !== index);
    setEmails(newEmails.length === 0 ? [''] : newEmails);
  };

  const updateEmail = (index: number, value: string) => {
    const newEmails = [...emails];
    newEmails[index] = value;
    setEmails(newEmails);
  };

  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const validEmails = emails.filter((email) => email.trim() && isValidEmail(email.trim()));
  const canSend = validEmails.length > 0 && !isSending;

  const handleSend = async () => {
    setIsSending(true);
    setSendResults(null);

    try {
      const result = await onSend(validEmails);
      setSendResults(result.results);
    } catch (error: any) {
      console.error('Failed to send test:', error);
      setSendResults([
        {
          email: 'Error',
          status: 'failed',
          error: error.message || 'Failed to send test emails',
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleClose = () => {
    setEmails(['']);
    setSendResults(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <Card className="w-full max-w-2xl mx-4 shadow-2xl">
        <CardHeader className="border-b">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl">Send Test Email</CardTitle>
              <CardDescription className="mt-1">
                Send a test to up to 10 email addresses (sent immediately)
              </CardDescription>
            </div>
            <Button variant="ghost" size="icon" onClick={handleClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-6">
          {sendResults ? (
            // Show results after sending
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <span className="font-semibold">Test Results</span>
              </div>
              {sendResults.map((result, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-3">
                    {result.status === 'sent' ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-600" />
                    )}
                    <span className="text-sm">{result.email}</span>
                  </div>
                  <Badge variant={result.status === 'sent' ? 'default' : 'destructive'}>
                    {result.status}
                  </Badge>
                </div>
              ))}
              {sendResults.some((r) => r.error) && (
                <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                  <p className="text-sm text-red-800 dark:text-red-200 font-medium mb-1">Errors:</p>
                  {sendResults
                    .filter((r) => r.error)
                    .map((r, idx) => (
                      <p key={idx} className="text-xs text-red-700 dark:text-red-300">
                        • {r.email}: {r.error}
                      </p>
                    ))}
                </div>
              )}
            </div>
          ) : (
            // Show email input fields
            <div className="space-y-3">
              {emails.map((email, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    type="email"
                    placeholder="recipient@example.com"
                    value={email}
                    onChange={(e) => updateEmail(index, e.target.value)}
                    className={`flex-1 ${
                      email && !isValidEmail(email) ? 'border-red-500 focus-visible:ring-red-500' : ''
                    }`}
                    disabled={isSending}
                  />
                  {emails.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeEmailField(index)}
                      disabled={isSending}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                    </Button>
                  )}
                </div>
              ))}

              {emails.length < 10 && (
                <Button variant="outline" onClick={addEmailField} className="w-full" disabled={isSending}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Email Address
                </Button>
              )}

              <div className="mt-4 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  💡 <strong>Tip:</strong> Test emails are sent immediately and have [TEST] in the subject line.
                  {validEmails.length > 0 && (
                    <span className="block mt-1">Ready to send to {validEmails.length} recipient(s).</span>
                  )}
                </p>
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="border-t pt-4 flex justify-between">
          {sendResults ? (
            <>
              <Button variant="outline" onClick={handleClose}>
                Close
              </Button>
              <Button
                onClick={() => {
                  setSendResults(null);
                  setEmails(['']);
                }}
              >
                Send Another Test
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleClose} disabled={isSending}>
                Cancel
              </Button>
              <Button onClick={handleSend} disabled={!canSend}>
                {isSending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Send Test ({validEmails.length})
                  </>
                )}
              </Button>
            </>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}

