'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Mail, MessageSquare, MessageCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface FirstCampaignWizardProps {
  onComplete: () => void;
  onSkip: () => void;
}

export function FirstCampaignWizard({ onComplete, onSkip }: FirstCampaignWizardProps) {
  const router = useRouter();
  const [channel, setChannel] = useState<'email' | 'sms' | 'whatsapp'>('email');
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');

  const handleCreate = () => {
    // Navigate to campaign creation page with pre-filled data
    const params = new URLSearchParams({
      channel,
      name: name || 'My First Campaign',
      ...(channel === 'email' && subject ? { subject } : {}),
    });
    
    router.push(`/campaigns/new?${params.toString()}`);
    onComplete();
  };

  return (
    <div className="space-y-6 py-4">
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Create Your First Campaign</h2>
        <p className="text-muted-foreground">
          Choose a channel and we'll guide you through creating your first campaign
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <Label className="text-base mb-3 block">Choose Channel</Label>
          <div className="grid grid-cols-3 gap-4">
              <label className="relative">
                <input
                  type="radio"
                  value="email"
                  checked={channel === 'email'}
                  onChange={() => setChannel('email')}
                  className="peer sr-only"
                />
                <div className="flex flex-col items-center p-4 border-2 rounded-lg cursor-pointer transition-all peer-checked:border-primary peer-checked:bg-primary/5 hover:border-primary/50">
                  <Mail className="w-8 h-8 mb-2 text-primary" />
                  <span className="font-medium">Email</span>
                </div>
              </label>
              <label className="relative">
                <input
                  type="radio"
                  value="sms"
                  checked={channel === 'sms'}
                  onChange={() => setChannel('sms')}
                  className="peer sr-only"
                />
                <div className="flex flex-col items-center p-4 border-2 rounded-lg cursor-pointer transition-all peer-checked:border-primary peer-checked:bg-primary/5 hover:border-primary/50">
                  <MessageSquare className="w-8 h-8 mb-2 text-primary" />
                  <span className="font-medium">SMS</span>
                </div>
              </label>
              <label className="relative">
                <input
                  type="radio"
                  value="whatsapp"
                  checked={channel === 'whatsapp'}
                  onChange={() => setChannel('whatsapp')}
                  className="peer sr-only"
                />
                <div className="flex flex-col items-center p-4 border-2 rounded-lg cursor-pointer transition-all peer-checked:border-primary peer-checked:bg-primary/5 hover:border-primary/50">
                  <MessageCircle className="w-8 h-8 mb-2 text-primary" />
                  <span className="font-medium">WhatsApp</span>
                </div>
              </label>
            </div>
        </div>

        <div>
          <Label htmlFor="campaign-name">Campaign Name</Label>
          <Input
            id="campaign-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="My First Campaign"
            className="mt-1"
          />
        </div>

        {channel === 'email' && (
          <div>
            <Label htmlFor="email-subject">Email Subject</Label>
            <Input
              id="email-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Welcome to our platform!"
              className="mt-1"
            />
          </div>
        )}

        <div className="flex gap-3 pt-4">
          <Button
            onClick={handleCreate}
            className="flex-1"
            size="lg"
          >
            Create Campaign
          </Button>
          <Button
            onClick={onSkip}
            variant="outline"
          >
            Skip
          </Button>
        </div>
      </div>
    </div>
  );
}
