'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Mail, Users, Zap, BarChart3, Settings, HelpCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface TourStep {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  color: string;
}

const tourSteps: TourStep[] = [
  {
    id: 'campaigns',
    title: 'Campaigns',
    description: 'Create and send email, SMS, and WhatsApp campaigns',
    icon: Mail,
    href: '/campaigns',
    color: 'text-blue-500',
  },
  {
    id: 'contacts',
    title: 'Contacts',
    description: 'Manage your contact list and segments',
    icon: Users,
    href: '/contacts',
    color: 'text-emerald-500',
  },
  {
    id: 'automation',
    title: 'Automation',
    description: 'Build automated marketing workflows',
    icon: Zap,
    href: '/automation',
    color: 'text-amber-500',
  },
  {
    id: 'analytics',
    title: 'Analytics',
    description: 'Track campaign performance and engagement',
    icon: BarChart3,
    href: '/dashboard',
    color: 'text-purple-500',
  },
  {
    id: 'settings',
    title: 'Settings',
    description: 'Configure your workspace and preferences',
    icon: Settings,
    href: '/settings',
    color: 'text-gray-500',
  },
  {
    id: 'help',
    title: 'Help Center',
    description: 'Get help and learn how to use features',
    icon: HelpCircle,
    href: '/help',
    color: 'text-pink-500',
  },
];

interface ProductTourProps {
  onComplete: () => void;
}

export function ProductTour({ onComplete }: ProductTourProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);

  const handleExplore = (step: TourStep) => {
    router.push(step.href);
    onComplete();
  };

  const currentTourStep = tourSteps[currentStep];

  return (
    <div className="space-y-6 py-4">
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Explore Key Features</h2>
        <p className="text-muted-foreground">
          Let's take a quick tour of what VIZIQO can do
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {tourSteps.map((step) => {
          const Icon = step.icon;
          return (
            <Card
              key={step.id}
              className="cursor-pointer hover:shadow-md transition-all"
              onClick={() => handleExplore(step)}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg bg-muted ${step.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-sm mb-1">{step.title}</h3>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {step.description}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex gap-3 pt-4">
        <Button
          onClick={onComplete}
          className="flex-1"
          variant="outline"
        >
          I'll explore later
        </Button>
        <Button
          onClick={() => router.push('/dashboard')}
          className="flex-1"
        >
          Go to Dashboard
        </Button>
      </div>
    </div>
  );
}
