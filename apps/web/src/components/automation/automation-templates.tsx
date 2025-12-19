'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Mail, Calendar, Tag, ShoppingCart, RefreshCw } from 'lucide-react';

interface AutomationTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  triggerType: string;
}

interface AutomationTemplatesProps {
  templates: AutomationTemplate[];
  onSelectTemplate: (template: AutomationTemplate) => void;
}

const categoryIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  Onboarding: Mail,
  Engagement: Calendar,
  Nurture: Tag,
  'E-commerce': ShoppingCart,
  Retention: RefreshCw,
};

const categoryColors: Record<string, string> = {
  Onboarding: 'bg-blue-500/10 text-blue-500',
  Engagement: 'bg-purple-500/10 text-purple-500',
  Nurture: 'bg-green-500/10 text-green-500',
  'E-commerce': 'bg-orange-500/10 text-orange-500',
  Retention: 'bg-pink-500/10 text-pink-500',
};

export function AutomationTemplates({ templates, onSelectTemplate }: AutomationTemplatesProps) {
  const groupedTemplates = React.useMemo(() => {
    const groups: Record<string, AutomationTemplate[]> = {};
    templates.forEach((template) => {
      if (!groups[template.category]) {
        groups[template.category] = [];
      }
      groups[template.category].push(template);
    });
    return groups;
  }, [templates]);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-semibold mb-2">Pre-built Templates</h2>
        <p className="text-muted-foreground">
          Start with a template or build your own automation from scratch
        </p>
      </div>

      {Object.entries(groupedTemplates).map(([category, categoryTemplates]) => {
        const Icon = categoryIcons[category] || Sparkles;
        const colorClass = categoryColors[category] || 'bg-muted text-muted-foreground';

        return (
          <div key={category} className="space-y-4">
            <div className="flex items-center gap-2">
              <div className={`p-2 rounded-lg ${colorClass}`}>
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-xl font-semibold">{category}</h3>
              <Badge variant="secondary" className="text-xs">
                {categoryTemplates.length}
              </Badge>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {categoryTemplates.map((template) => (
                <Card
                  key={template.id}
                  className="hover:shadow-lg transition-shadow cursor-pointer group"
                  onClick={() => onSelectTemplate(template)}
                >
                  <CardHeader>
                    <CardTitle className="text-lg group-hover:text-primary transition-colors">
                      {template.name}
                    </CardTitle>
                    <CardDescription className="line-clamp-2">
                      {template.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button variant="outline" className="w-full gap-2" asChild>
                      <span>
                        Use Template
                        <Sparkles className="w-4 h-4" />
                      </span>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}







