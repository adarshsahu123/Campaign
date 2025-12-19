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
import { EmailTemplatePicker, type SystemEmailTemplate } from './email-template-picker';
import { SmsTemplatePicker, type WorkspaceTemplate } from './sms-template-picker';
import { generateEmailHtml } from '@viziqo/shared';
import { useAuthStore } from '@/stores/auth-store';
import { WATemplateSelector } from '@/components/whatsapp/wa-template-selector';
import type { WATemplate } from '@/types/api';
import { api } from '@/lib/api-client';
import { MessagePreviewModal } from './message-preview-modal';
import { Eye } from 'lucide-react';

interface NodeConfigPanelProps {
  node: FlowNode | null;
  onClose: () => void;
  onUpdate: (nodeId: string, data: Partial<FlowNode['data']>) => void;
  onDelete?: (nodeId: string) => void;
}

export function NodeConfigPanel({ node, onClose, onUpdate, onDelete }: NodeConfigPanelProps) {
  console.log('🔵 NodeConfigPanel rendered, onUpdate:', onUpdate);
  console.log('🔵 onUpdate.toString():', onUpdate.toString().substring(0, 200));
  if (!node) return null;
  const { workspace } = useAuthStore();
  const workspaceId = workspace?.id || '';
  const [showActionTypePicker, setShowActionTypePicker] = React.useState(() => !node.data?.config?.actionType);
  const [showPreview, setShowPreview] = React.useState(false);
  const [previewType, setPreviewType] = React.useState<'email' | 'sms' | 'whatsapp'>('email');
  
  // Load template content on mount if templateName exists but content is empty
  React.useEffect(() => {
    const loadTemplateContent = async () => {
      const config = node.data?.config;
      if (!config) return;
      
      // For Email templates
      if (config.actionType === 'SEND_EMAIL' && config.templateName && !config.content) {
        try {
          console.log('🔄 Auto-loading email template:', config.templateName);
          const template: SystemEmailTemplate = await api.get(`/templates/system/by-name/${encodeURIComponent(config.templateName)}`);
          const htmlContent = generateEmailHtml(template.blocks);
          
          onUpdate(node.id, {
            ...node.data,
            config: {
              ...(node.data.config || {}),
              subject: template.subject,
              content: htmlContent,
            },
          });
          console.log('✅ Email template auto-loaded:', template.name);
        } catch (error) {
          console.error('❌ Failed to auto-load email template:', error);
        }
      }
      
      // For SMS templates - similar logic
      if (config.actionType === 'SEND_SMS' && config.templateName && !config.content) {
        try {
          console.log('🔄 Auto-loading SMS template:', config.templateName);
          const templates: WorkspaceTemplate[] = await api.get(`/templates?workspaceId=${workspaceId}&channel=SMS`);
          const template = templates.find(t => t.name === config.templateName);
          if (template) {
            onUpdate(node.id, {
              ...node.data,
              config: {
                ...(node.data.config || {}),
                content: template.content.body || '',
              },
            });
            console.log('✅ SMS template auto-loaded:', template.name);
          }
        } catch (error) {
          console.error('❌ Failed to auto-load SMS template:', error);
        }
      }
    };
    
    loadTemplateContent();
  }, [node.id]); // Only run when node changes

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




  // Keep the picker hidden once an action type is set, unless user explicitly opens it
  React.useEffect(() => {
    if (!node.data?.config?.actionType) {
      setShowActionTypePicker(true);
    }
  }, [node.data?.config?.actionType]);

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
            {showActionTypePicker ? (
              <div className="space-y-2">
                <Label htmlFor="action-type">Action Type</Label>
                <Select
                  value={node.data.config?.actionType || ''}
                  onValueChange={(value) => {
                    handleConfigUpdate('actionType', value);
                    setShowActionTypePicker(false);
                  }}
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
            ) : (
              <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2">
                <div className="text-sm">
                  <span className="text-muted-foreground">Action:</span>{' '}
                  <span className="font-medium">{node.data.config?.actionType}</span>
                </div>
              </div>
            )}

            {/* Email Configuration */}
            {node.data.config?.actionType === 'SEND_EMAIL' && (
              <>
                <div className="space-y-2">
                  <Label>Select Template</Label>
                  <div className="text-xs text-muted-foreground mb-1">
                    Current: {node.data.config?.templateName || '(none)'}
                  </div>
                  <EmailTemplatePicker
                    value={node.data.config?.templateName || ''}
                    onSelectTemplate={(tpl) => {
                      console.log('🎯 Template selected:', tpl.name);
                      const html = generateEmailHtml(tpl.blocks || []);
                      const newConfig = {
                        ...node.data,
                        config: {
                          ...(node.data.config || {}),
                          templateName: tpl.name,
                          subject: tpl.subject || '',
                          content: html,
                        },
                      };
                      console.log('🎯 Calling onUpdate with:', newConfig);
                      onUpdate(node.id, newConfig);
                      console.log('🎯 onUpdate completed');
                    }}
                  />
                </div>
                
                {node.data.config?.templateName && (
                  <>
                    <div className="rounded-md bg-muted/50 p-3 space-y-2">
                      <div>
                        <div className="text-xs font-medium text-muted-foreground mb-1">Subject</div>
                        <div className="text-sm">{node.data.config?.subject || 'No subject'}</div>
                      </div>
                      <div>
                        <div className="text-xs font-medium text-muted-foreground mb-1">Content Preview</div>
                        <div className="text-xs text-muted-foreground max-h-32 overflow-y-auto">
                          {node.data.config?.content ? (
                            <div dangerouslySetInnerHTML={{ __html: node.data.config.content.substring(0, 500) + '...' }} />
                          ) : (
                            'No content'
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setPreviewType('email');
                        setShowPreview(true);
                      }}
                      disabled={!node.data.config?.content}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      Preview Email
                    </Button>
                  </>
                )}
              </>
            )}

            {/* SMS Configuration */}
            {node.data.config?.actionType === 'SEND_SMS' && (
              <>
                <div className="space-y-2">
                  <Label>Select SMS Template</Label>
                  {workspaceId ? (
                    <SmsTemplatePicker
                      workspaceId={workspaceId}
                      value={node.data.config?.templateId || ''}
                      onSelectTemplate={(tpl) => {
                        const raw = tpl.content;
                        const text =
                          typeof raw === 'string'
                            ? raw
                            : (raw?.text as string) || (raw?.content as string) || '';
                        onUpdate(node.id, {
                          ...node.data,
                          config: {
                            ...(node.data.config || {}),
                            templateId: tpl.id,
                            templateName: tpl.name,
                            content: text,
                          },
                        });
                      }}
                    />
                  ) : (
                    <div className="text-xs text-muted-foreground">Select a workspace to load SMS templates.</div>
                  )}
                </div>
                
                {node.data.config?.templateName && (
                  <>
                    <div className="rounded-md bg-muted/50 p-3 space-y-2">
                      <div className="text-xs font-medium text-muted-foreground mb-1">Message</div>
                      <div className="text-sm whitespace-pre-wrap">{node.data.config?.content || 'No message'}</div>
                    </div>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setPreviewType('sms');
                        setShowPreview(true);
                      }}
                      disabled={!node.data.config?.content}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      Preview SMS
                    </Button>
                  </>
                )}
              </>
            )}

            {/* WhatsApp Configuration */}
            {node.data.config?.actionType === 'SEND_WHATSAPP' && (
              <>
                <WATemplateSelector
                  selectedTemplate={node.data.config?.waTemplate || null}
                  onSelectTemplate={(tpl: WATemplate) => {
                    onUpdate(node.id, {
                      ...node.data,
                      config: {
                        ...(node.data.config || {}),
                        waTemplate: tpl,
                        templateId: tpl.id,
                        templateName: tpl.name,
                      },
                    });
                  }}
                  onVariablesChange={(vars) => {
                    onUpdate(node.id, {
                      ...node.data,
                      config: {
                        ...(node.data.config || {}),
                        templateVariables: vars,
                      },
                    });
                  }}
                  compact
                />
                
                {node.data.config?.waTemplate && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-2"
                    onClick={() => {
                      setPreviewType('whatsapp');
                      setShowPreview(true);
                    }}
                  >
                    <Eye className="w-4 h-4 mr-2" />
                    Preview WhatsApp
                  </Button>
                )}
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

      {/* Preview Modal */}
      <MessagePreviewModal
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        type={previewType}
        subject={previewType === 'email' ? node.data.config?.subject : undefined}
        content={
          previewType === 'email' 
            ? (node.data.config?.content || '')
            : previewType === 'sms'
            ? (node.data.config?.content || '')
            : (node.data.config?.waTemplate?.body || '')
        }
      />
    </Card>
  );
}

