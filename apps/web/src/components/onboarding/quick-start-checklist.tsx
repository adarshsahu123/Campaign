'use client';

import React from 'react';
import { Check, Circle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { useOnboarding } from '@/contexts/onboarding-context';

interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  href?: string;
  action?: () => void;
}

const checklistItems: ChecklistItem[] = [
  {
    id: 'create-campaign',
    title: 'Create your first campaign',
    description: 'Send emails, SMS, or WhatsApp messages',
    href: '/campaigns/new',
  },
  {
    id: 'import-contacts',
    title: 'Import contacts',
    description: 'Add contacts from CSV or manually',
    href: '/contacts/import',
  },
  {
    id: 'setup-automation',
    title: 'Set up automation',
    description: 'Create automated workflows',
    href: '/automation/new',
  },
  {
    id: 'verify-domain',
    title: 'Verify your domain',
    description: 'Improve email deliverability',
    href: '/settings/domains',
  },
];

export function QuickStartChecklist() {
  const router = useRouter();
  const { isStepCompleted } = useOnboarding();

  const handleItemClick = (item: ChecklistItem) => {
    if (item.href) {
      router.push(item.href);
    } else if (item.action) {
      item.action();
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold mb-2">Quick Start Checklist</h2>
        <p className="text-muted-foreground">
          Complete these steps to get the most out of VIZIQO
        </p>
      </div>

      <div className="space-y-3">
        {checklistItems.map((item) => {
          const isCompleted = isStepCompleted(item.id);
          
          return (
            <Card
              key={item.id}
              className={`cursor-pointer transition-all hover:shadow-md ${
                isCompleted ? 'opacity-75' : ''
              }`}
              onClick={() => handleItemClick(item)}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-4">
                  <div className="mt-0.5">
                    {isCompleted ? (
                      <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                        <Check className="w-4 h-4 text-white" />
                      </div>
                    ) : (
                      <Circle className="w-6 h-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className={`font-medium ${isCompleted ? 'line-through text-muted-foreground' : ''}`}>
                      {item.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
