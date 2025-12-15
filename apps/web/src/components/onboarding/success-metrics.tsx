'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, TrendingUp, Users, Send, Target } from 'lucide-react';
import { useOnboarding } from '@/contexts/onboarding-context';

export function SuccessMetrics() {
  const { getProgress, state } = useOnboarding();
  const progress = getProgress();

  const metrics = [
    {
      icon: CheckCircle2,
      label: 'Onboarding Progress',
      value: `${Math.round(progress)}%`,
      color: 'text-primary',
    },
    {
      icon: Users,
      label: 'Contacts Added',
      value: '0',
      color: 'text-emerald-500',
    },
    {
      icon: Send,
      label: 'Campaigns Created',
      value: '0',
      color: 'text-blue-500',
    },
    {
      icon: Target,
      label: 'Automations Set Up',
      value: '0',
      color: 'text-amber-500',
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your Progress</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <div key={metric.label} className="flex items-center gap-3">
                <div className={`p-2 rounded-lg bg-muted ${metric.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{metric.label}</p>
                  <p className="text-lg font-semibold">{metric.value}</p>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
