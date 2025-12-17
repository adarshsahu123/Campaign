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

  // Check if it's a trigger node
  const isTriggerNode = nodeType === 'trigger' 
    || nodeType === NodeType.TRIGGER 
    || (nodeType as any) === 'TRIGGER'
    || !!node.data?.config?.triggerType;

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

        {isTriggerNode && (
          <>
            <div className="space-y-2">
              <Label htmlFor="trigger-type">Trigger Type</Label>
              <Select
                value={node.data.config?.triggerType || ''}
                onValueChange={(value) => handleConfigUpdate('triggerType', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select trigger" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CONTACT_CREATED">New Contact</SelectItem>
                  <SelectItem value="TAG_ADDED">Tag Added</SelectItem>
                  <SelectItem value="DATE_MATCH">Date Match</SelectItem>
                  <SelectItem value="WEBHOOK">Webhook</SelectItem>
                  <SelectItem value="WA_REPLIED">WhatsApp Reply</SelectItem>
                  <SelectItem value="CAMPAIGN_OPENED">Campaign Opened</SelectItem>
                  <SelectItem value="CAMPAIGN_CLICKED">Campaign Clicked</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Date Match Configuration */}
            {node.data.config?.triggerType === 'DATE_MATCH' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="date-type">Date Type</Label>
                  <Select
                    value={node.data.config?.dateType || 'birthday'}
                    onValueChange={(value) => handleConfigUpdate('dateType', value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="birthday">Birthday</SelectItem>
                      <SelectItem value="anniversary">Anniversary</SelectItem>
                      <SelectItem value="custom">Custom Date Field</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {node.data.config?.dateType === 'custom' && (
                  <div className="space-y-2">
                    <Label htmlFor="date-field">Custom Date Field Name</Label>
                    <Input
                      id="date-field"
                      value={node.data.config?.dateField || ''}
                      onChange={(e) => handleConfigUpdate('dateField', e.target.value)}
                      placeholder="e.g., renewalDate, subscriptionDate"
                    />
                    <p className="text-xs text-muted-foreground">
                      Name of the custom field containing the date
                    </p>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="days-before">Days Before (optional)</Label>
                  <Input
                    id="days-before"
                    type="number"
                    value={node.data.config?.daysBefore || 0}
                    onChange={(e) => handleConfigUpdate('daysBefore', parseInt(e.target.value) || 0)}
                    placeholder="0"
                  />
                  <p className="text-xs text-muted-foreground">
                    Trigger X days before the date (e.g., 7 for a week before)
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="days-after">Days After (optional)</Label>
                  <Input
                    id="days-after"
                    type="number"
                    value={node.data.config?.daysAfter || 0}
                    onChange={(e) => handleConfigUpdate('daysAfter', parseInt(e.target.value) || 0)}
                    placeholder="0"
                  />
                  <p className="text-xs text-muted-foreground">
                    Trigger X days after the date
                  </p>
                </div>
              </>
            )}

            {/* Webhook Configuration */}
            {node.data.config?.triggerType === 'WEBHOOK' && (
              <div className="space-y-2">
                <Label htmlFor="webhook-url">Webhook URL</Label>
                <Input
                  id="webhook-url"
                  value={node.data.config?.webhookUrl || ''}
                  onChange={(e) => handleConfigUpdate('webhookUrl', e.target.value)}
                  placeholder="https://api.example.com/webhook"
                  disabled
                />
                <p className="text-xs text-muted-foreground">
                  Webhook URL will be generated after automation is saved
                </p>
                <div className="p-3 bg-muted rounded-md">
                  <p className="text-xs font-medium mb-1">Webhook Endpoint:</p>
                  <code className="text-xs break-all">
                    POST /api/v1/automations/webhook/{'{automationId}'}
                  </code>
                  <p className="text-xs text-muted-foreground mt-2">
                    Send POST requests with: {'{'}contactId or contactEmail, data{'}'}
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

