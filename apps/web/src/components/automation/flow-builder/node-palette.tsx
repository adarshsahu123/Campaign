'use client';

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Mail, MessageSquare, MessageCircle, Clock, GitBranch, UserPlus, Tag, Calendar, Webhook, Zap } from 'lucide-react';
import { NodeType, ActionType, AutomationTrigger } from '../types';

interface NodePaletteItem {
  type: NodeType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  category: 'trigger' | 'action' | 'logic';
  config?: {
    actionType?: ActionType;
    triggerType?: AutomationTrigger;
  };
}

const nodeItems: NodePaletteItem[] = [
  // Triggers
  {
    type: NodeType.TRIGGER,
    label: 'New Contact',
    icon: UserPlus,
    description: 'Trigger when a new contact is created',
    category: 'trigger',
    config: { triggerType: AutomationTrigger.CONTACT_CREATED },
  },
  {
    type: NodeType.TRIGGER,
    label: 'Tag Added',
    icon: Tag,
    description: 'Trigger when a tag is added to a contact',
    category: 'trigger',
    config: { triggerType: AutomationTrigger.TAG_ADDED },
  },
  {
    type: NodeType.TRIGGER,
    label: 'Date Match',
    icon: Calendar,
    description: 'Trigger on specific dates (birthday, anniversary)',
    category: 'trigger',
    config: { triggerType: AutomationTrigger.DATE_MATCH },
  },
  {
    type: NodeType.TRIGGER,
    label: 'Webhook',
    icon: Webhook,
    description: 'Trigger from external webhook',
    category: 'trigger',
    config: { triggerType: AutomationTrigger.WEBHOOK },
  },
  // Actions
  {
    type: NodeType.ACTION,
    label: 'Action (Choose)',
    icon: Zap,
    description: 'Add an action and choose the type later',
    category: 'action',
    config: {},
  },
  {
    type: NodeType.ACTION,
    label: 'Send Email',
    icon: Mail,
    description: 'Send an email to the contact',
    category: 'action',
    config: { actionType: ActionType.SEND_EMAIL },
  },
  {
    type: NodeType.ACTION,
    label: 'Send SMS',
    icon: MessageSquare,
    description: 'Send an SMS to the contact',
    category: 'action',
    config: { actionType: ActionType.SEND_SMS },
  },
  {
    type: NodeType.ACTION,
    label: 'Send WhatsApp',
    icon: MessageCircle,
    description: 'Send a WhatsApp message',
    category: 'action',
    config: { actionType: ActionType.SEND_WHATSAPP },
  },
  {
    type: NodeType.ACTION,
    label: 'Add Tag',
    icon: Tag,
    description: 'Add a tag to the contact',
    category: 'action',
    config: { actionType: ActionType.ADD_TAG },
  },
  // Logic
  {
    type: NodeType.DELAY,
    label: 'Wait',
    icon: Clock,
    description: 'Wait for a specified duration',
    category: 'logic',
  },
  {
    type: NodeType.BRANCH,
    label: 'Condition',
    icon: GitBranch,
    description: 'Branch based on conditions',
    category: 'logic',
  },
];

interface NodePaletteProps {
  onNodeSelect: (item: NodePaletteItem) => void;
}

export function NodePalette({ onNodeSelect }: NodePaletteProps) {
  const groupedItems = useMemo(() => {
    const groups: Record<string, NodePaletteItem[]> = {
      trigger: [],
      action: [],
      logic: [],
    };
    nodeItems.forEach((item) => {
      groups[item.category].push(item);
    });
    return groups;
  }, []);

  return (
    <Card className="w-64 h-full overflow-y-auto">
      <CardHeader>
        <CardTitle className="text-lg">Node Palette</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Triggers */}
        <div>
          <h3 className="text-sm font-semibold mb-2 text-muted-foreground">Triggers</h3>
          <div className="space-y-2">
            {groupedItems.trigger.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  draggable
                  onDragStart={(e) => {
                    console.log('Drag start:', item);
                    e.dataTransfer.setData('application/reactflow', JSON.stringify(item));
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.dropEffect = 'move';
                  }}
                  onClick={() => onNodeSelect(item)}
                  className="w-full p-3 text-left rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-colors group cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-1.5 rounded bg-purple-500/10 group-hover:bg-purple-500/20">
                      <Icon className="w-4 h-4 text-purple-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm">{item.label}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{item.description}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div>
          <h3 className="text-sm font-semibold mb-2 text-muted-foreground">Actions</h3>
          <div className="space-y-2">
            {groupedItems.action.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  draggable
                  onDragStart={(e) => {
                    console.log('Drag start:', item);
                    e.dataTransfer.setData('application/reactflow', JSON.stringify(item));
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.dropEffect = 'move';
                  }}
                  onClick={() => onNodeSelect(item)}
                  className="w-full p-3 text-left rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-colors group cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-1.5 rounded bg-blue-500/10 group-hover:bg-blue-500/20">
                      <Icon className="w-4 h-4 text-blue-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm">{item.label}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{item.description}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Logic */}
        <div>
          <h3 className="text-sm font-semibold mb-2 text-muted-foreground">Logic</h3>
          <div className="space-y-2">
            {groupedItems.logic.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  draggable
                  onDragStart={(e) => {
                    console.log('Drag start:', item);
                    e.dataTransfer.setData('application/reactflow', JSON.stringify(item));
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.dropEffect = 'move';
                  }}
                  onClick={() => onNodeSelect(item)}
                  className="w-full p-3 text-left rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-colors group cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-1.5 rounded bg-amber-500/10 group-hover:bg-amber-500/20">
                      <Icon className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm">{item.label}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{item.description}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

