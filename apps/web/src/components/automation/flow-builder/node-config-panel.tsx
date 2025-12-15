'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Trash2 } from 'lucide-react';
import type { FlowNode } from '../types';
import { NodeType } from '../types';

interface NodeConfigPanelProps {
  node: FlowNode | null;
  onClose: () => void;
  onUpdate: (nodeId: string, data: Partial<FlowNode['data']>) => void;
  onDelete?: (nodeId: string) => void;
}

export function NodeConfigPanel({ node, onClose, onUpdate, onDelete }: NodeConfigPanelProps) {
  if (!node) return null;

  // Handle both string and enum node types
  const nodeType = typeof node.type === 'string' 
    ? node.type 
    : (node.type as any)?.valueOf?.() || String(node.type);
  
  // Check if it's an action node - handle both string 'action' and enum NodeType.ACTION
  const isActionNode = nodeType === 'action' 
    || nodeType === NodeType.ACTION 
    || (nodeType as any) === 'ACTION'
    || !!node.data?.config?.actionType;

  const handleUpdate = (field: string, value: any) => {
    onUpdate(node.id, {
      ...node.data,
      [field]: value,
    });
  };

  const handleConfigUpdate = (field: string, value: any) => {
    onUpdate(node.id, {
      ...node.data,
      config: {
        ...(node.data.config || {}),
        [field]: value,
      },
    });
  };

  return (
    <Card className="w-80 h-full overflow-y-auto border-l border-border shadow-lg">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 border-b border-border">
        <CardTitle className="text-lg font-semibold">Configure Node</CardTitle>
        <div className="flex items-center gap-2">
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                if (onDelete && node) {
                  onDelete(node.id);
                  onClose();
                }
              }}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
              title="Delete node"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" onClick={onClose} title="Close">
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="label">Label</Label>
          <Input
            id="label"
            value={node.data.label || ''}
            onChange={(e) => handleUpdate('label', e.target.value)}
            placeholder="Node label"
          />
        </div>

        {isActionNode && (
          <>
            <div className="space-y-2">
              <Label htmlFor="action-type">Action Type</Label>
              <Select
                value={node.data.config?.actionType || ''}
                onValueChange={(value) => handleConfigUpdate('actionType', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select action" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SEND_EMAIL">Send Email</SelectItem>
                  <SelectItem value="SEND_SMS">Send SMS</SelectItem>
                  <SelectItem value="SEND_WHATSAPP">Send WhatsApp</SelectItem>
                  <SelectItem value="ADD_TAG">Add Tag</SelectItem>
                  <SelectItem value="REMOVE_TAG">Remove Tag</SelectItem>
                  <SelectItem value="UPDATE_FIELD">Update Field</SelectItem>
                  <SelectItem value="CALL_WEBHOOK">Call Webhook</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Email Configuration */}
            {node.data.config?.actionType === 'SEND_EMAIL' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="email-subject">Email Subject</Label>
                  <Input
                    id="email-subject"
                    value={node.data.config?.subject || ''}
                    onChange={(e) => handleConfigUpdate('subject', e.target.value)}
                    placeholder="Welcome to our platform!"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email-content">Email Content (HTML)</Label>
                  <Textarea
                    id="email-content"
                    value={node.data.config?.content || ''}
                    onChange={(e) => handleConfigUpdate('content', e.target.value)}
                    placeholder="<h1>Welcome {{firstName}}!</h1><p>Thank you for joining us.</p>"
                    rows={8}
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    Use HTML format. Variables: {'{{firstName}}'}, {'{{lastName}}'}, {'{{email}}'}
                  </p>
                </div>
              </>
            )}
          </>
        )}

        {nodeType === 'delay' && (
          <div className="space-y-2">
            <Label htmlFor="duration">Duration</Label>
            <div className="flex gap-2">
              <Input
                id="duration-value"
                type="number"
                value={node.data.config?.durationValue || 1}
                onChange={(e) =>
                  handleUpdate('config', {
                    ...node.data.config,
                    durationValue: parseInt(e.target.value) || 1,
                  })
                }
                placeholder="1"
              />
              <Select
                value={node.data.config?.durationUnit || 'days'}
                onValueChange={(value) =>
                  handleUpdate('config', {
                    ...node.data.config,
                    durationUnit: value,
                  })
                }
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="minutes">Minutes</SelectItem>
                  <SelectItem value="hours">Hours</SelectItem>
                  <SelectItem value="days">Days</SelectItem>
                  <SelectItem value="weeks">Weeks</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {nodeType === 'branch' && (
          <div className="space-y-2">
            <Label htmlFor="condition">Condition</Label>
            <Select
              value={node.data.config?.condition || ''}
              onValueChange={(value) =>
                handleUpdate('config', {
                  ...node.data.config,
                  condition: value,
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select condition" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="has_tag">Has Tag</SelectItem>
                <SelectItem value="field_equals">Field Equals</SelectItem>
                <SelectItem value="opened_campaign">Opened Campaign</SelectItem>
                <SelectItem value="clicked_link">Clicked Link</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

