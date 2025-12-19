'use client';

import React, { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { FlowCanvas } from '@/components/automation/flow-builder/flow-canvas';
import { NodePalette } from '@/components/automation/flow-builder/node-palette';
import { FlowControls } from '@/components/automation/flow-builder/flow-controls';
import { NodeConfigPanel } from '@/components/automation/flow-builder/node-config-panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import { AutomationTemplates } from '@/components/automation/automation-templates';
import type { Node, Edge, Connection } from 'reactflow';
import type { FlowNode, FlowEdge, Automation } from '@/components/automation/types';
import { AutomationStatus, NodeType } from '@/components/automation/types';
// Simple UUID generator for client-side
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function NewAutomationPage() {
  const router = useRouter();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const workspaceId = workspace?.id;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [status, setStatus] = useState<AutomationStatus>(AutomationStatus.DRAFT);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [showTemplates, setShowTemplates] = useState(true);

  // Fetch templates
  interface AutomationTemplate {
    id: string;
    name: string;
    description: string;
    category: string;
    triggerType: string;
  }
  
  const { data: templates = [] } = useQuery<AutomationTemplate[]>({
    queryKey: ['automation-templates'],
    queryFn: async (): Promise<AutomationTemplate[]> => {
      const response = await api.get<AutomationTemplate[]>('/automations/templates');
      return response;
    },
  });

  // Create automation mutation
  // Clean React Flow nodes/edges to match DTO structure
  // Remove React Flow internal properties (width, height, dimensions, selected, positionAbsolute, dragging)
  const cleanGraph = useCallback((nodes: Node[], edges: Edge[]) => {
    const cleanedNodes = nodes.map((node) => {
      // React Flow sometimes changes type to 'dimensions' - we need to preserve the original type
      // Check if the node has triggerType or actionType in config to determine the real type
      let nodeType = node.type;
      if (node.type === 'dimensions' || !node.type) {
        if ((node.data?.config as any)?.triggerType) {
          nodeType = 'trigger';
        } else if ((node.data?.config as any)?.actionType) {
          nodeType = 'action';
        } else if (node.data?.label === 'Wait') {
          nodeType = 'delay';
        } else if (node.data?.label === 'Condition') {
          nodeType = 'branch';
        } else {
          nodeType = 'trigger'; // Default fallback
        }
      }

      return {
        id: node.id,
        type: nodeType,
        position: node.position,
        data: node.data,
      };
    });

    const cleanedEdges = edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      ...(edge.sourceHandle && { sourceHandle: edge.sourceHandle }),
      ...(edge.targetHandle && { targetHandle: edge.targetHandle }),
    }));

    return { nodes: cleanedNodes, edges: cleanedEdges };
  }, []);

  const createMutation = useMutation({
    mutationFn: async (data: {
      name: string;
      description?: string;
      graph: { nodes: any[]; edges: any[] };
      triggerType: string;
      status?: AutomationStatus; // Optional, will be set to DRAFT by default
    }) => {
      if (!workspaceId) {
        throw new Error('Workspace ID is required');
      }

      // Graph is already cleaned before being passed here
      // Note: status is not sent in the body - backend sets it to DRAFT by default
      const response = await api.post<Automation>('/automations', {
        name: data.name,
        description: data.description,
        graph: data.graph,
        triggerType: data.triggerType,
      }, {
        params: { workspaceId },
      });

      // If status is ACTIVE (publishing), update it after creation
      if (data.status === AutomationStatus.ACTIVE && response?.id && workspaceId) {
        await api.patch(`/automations/${response.id}/status`, {
          status: AutomationStatus.ACTIVE,
        }, {
          params: { workspaceId },
        });
        return { ...response, status: AutomationStatus.ACTIVE };
      }

      return response;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['automations', workspaceId] });
      toast({
        title: 'Automation created',
        description: 'Your automation has been saved successfully',
      });
      router.push('/automation');
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to create automation',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

  const handleTemplateSelect = useCallback((template: any) => {
    // Load template into flow builder
    if (template.graph) {
      setNodes(template.graph.nodes || []);
      setEdges(template.graph.edges || []);
      setName(template.name);
      setDescription(template.description);
      setShowTemplates(false);
    }
  }, []);

  const handleNodeSelect = useCallback((item: any) => {
    const newNode: Node = {
      id: generateUUID(),
      type: item.type,
      position: {
        x: Math.random() * 400 + 100,
        y: Math.random() * 400 + 100,
      },
      data: {
        label: item.label,
        description: item.description,
        config: item.config || {},
      },
    };
    setNodes((nds) => [...nds, newNode]);
  }, []);

  const handleNodesChange = useCallback((changes: any) => {
    // First, find if there's a new selection in the changes
    const selectChange = changes.find((c: any) => c.type === 'select' && c.selected === true);
    
    setNodes((nds) => {
      // Apply all changes to nodes
      const updated = nds.map((node) => {
        const change = changes.find((c: any) => c.id === node.id);
        if (change) {
          return { ...node, ...change };
        }
        return node;
      });
      
      // Update selectedNode AFTER nodes are updated, using the latest data
      if (selectChange) {
        const newSelectedNode = updated.find((n) => n.id === selectChange.id);
        if (newSelectedNode) {
          // Create a deep copy to ensure selectedNode has the latest config
          setSelectedNode({
            ...newSelectedNode,
            data: {
              ...newSelectedNode.data,
              config: { ...(newSelectedNode.data.config || {}) },
            },
          } as any);
        }
      } else {
        // Check if any node is still selected after changes
        const stillSelected = updated.find((n: any) => n.selected);
        if (!stillSelected) {
          setSelectedNode(null);
        }
      }
      
      return updated;
    });
  }, []);

  const handleEdgesChange = useCallback((changes: any) => {
    setEdges((eds) => {
      return eds.map((edge) => {
        const change = changes.find((c: any) => c.id === edge.id);
        return change ? { ...edge, ...change } : edge;
      });
    });
  }, []);

  const handleConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target) {
      return;
    }
    setEdges((eds) => [...eds, { ...connection, id: generateUUID(), source: connection.source!, target: connection.target! }]);
  }, []);

  const handleNodeUpdate = useCallback((nodeId: string, data: Partial<FlowNode['data']>) => {
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id !== nodeId) return node;
        // Deep merge the config object
        return {
          ...node,
          data: {
            ...node.data,
            ...data,
            config: {
              ...(node.data.config || {}),
              ...(data.config || {}),
            },
          },
        };
      })
    );
    
    // Keep the config panel in sync with deep merge
    setSelectedNode((prev) => {
      if (!prev || prev.id !== nodeId) return prev;
      return {
        ...prev,
        data: {
          ...prev.data,
          ...data,
          config: {
            ...(prev.data.config || {}),
            ...(data.config || {}),
          },
        },
      } as any;
    });
  }, []);

  const handleNodeDelete = useCallback((nodeId: string) => {
    setNodes((nds) => nds.filter((node) => node.id !== nodeId));
    setEdges((eds) => eds.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
    if (selectedNode?.id === nodeId) {
      setSelectedNode(null);
    }
  }, [selectedNode]);

  const handleNodesDelete = useCallback((nodeIds: string[]) => {
    setNodes((nds) => nds.filter((node) => !nodeIds.includes(node.id)));
    setEdges((eds) => eds.filter((edge) => !nodeIds.includes(edge.source) && !nodeIds.includes(edge.target)));
    if (selectedNode && nodeIds.includes(selectedNode.id)) {
      setSelectedNode(null);
    }
  }, [selectedNode]);

  const handleEdgesDelete = useCallback((edgeIds: string[]) => {
    setEdges((eds) => eds.filter((edge) => !edgeIds.includes(edge.id)));
  }, []);

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback((data: { item: any; position: { x: number; y: number } }) => {
    console.log('handleDrop called with:', data);
    if (!data || !data.item) {
      console.warn('Invalid drop data:', data);
      return;
    }

    // Ensure position is valid (not negative or off-screen)
    const validPosition = {
      x: Math.max(0, data.position.x),
      y: Math.max(0, data.position.y),
    };

    const newNode: Node = {
      id: generateUUID(),
      type: data.item.type as any, // Ensure type matches React Flow's expected types
      position: validPosition,
      data: {
        label: data.item.label,
        description: data.item.description,
        config: data.item.config || {},
      },
    };

    console.log('Adding new node:', newNode);
    setNodes((nds) => {
      const updated = [...nds, newNode];
      console.log('Updated nodes:', updated);
      return updated;
    });
  }, []);

  const handleSave = async () => {
    if (!name.trim()) {
      toast({
        title: 'Name required',
        description: 'Please enter a name for your automation',
        variant: 'destructive',
      });
      return;
    }

    if (nodes.length === 0) {
      toast({
        title: 'Flow required',
        description: 'Please add at least one node to your automation',
        variant: 'destructive',
      });
      return;
    }

    setIsSaving(true);
    try {
      // Check if node is a trigger by type or by checking if it has triggerType in config
      const triggerNode = nodes.find((n) => {
        return n.type === 'trigger' || (n.data?.config as any)?.triggerType;
      });
      if (!triggerNode) {
        toast({
          title: 'Trigger required',
          description: 'Please add a trigger node to start your automation',
          variant: 'destructive',
        });
        setIsSaving(false);
        return;
      }

      const cleanedGraph = cleanGraph(nodes, edges);
      
      // Debug: Log nodes before saving
      console.log('💾 Saving automation with nodes:', cleanedGraph.nodes.map(n => ({
        id: n.id,
        label: n.data?.label,
        type: n.type,
        actionType: n.data?.config?.actionType,
        subject: n.data?.config?.subject,
        templateName: n.data?.config?.templateName,
        hasContent: !!n.data?.config?.content,
      })));
      
      await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        graph: cleanedGraph,
        triggerType: triggerNode.data.config?.triggerType || 'MANUAL',
        status: AutomationStatus.DRAFT,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!name.trim()) {
      toast({
        title: 'Name required',
        description: 'Please enter a name for your automation',
        variant: 'destructive',
      });
      return;
    }

    if (nodes.length === 0) {
      toast({
        title: 'Flow required',
        description: 'Please add at least one node to your automation flow',
        variant: 'destructive',
      });
      return;
    }

    setIsPublishing(true);
    try {
      // Check if node is a trigger by type or by checking if it has triggerType in config
      const triggerNode = nodes.find((n) => {
        return n.type === 'trigger' || (n.data?.config as any)?.triggerType;
      });
      if (!triggerNode) {
        toast({
          title: 'Trigger required',
          description: 'Please add a trigger node from the palette (New Contact, Tag Added, Date Match, or Webhook) to start your automation',
          variant: 'destructive',
        });
        setIsPublishing(false);
        return;
      }

      const cleanedGraph = cleanGraph(nodes, edges);
      await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        graph: cleanedGraph,
        triggerType: triggerNode.data.config?.triggerType || 'MANUAL',
        status: AutomationStatus.ACTIVE,
      });
    } catch (error: any) {
      toast({
        title: 'Failed to publish automation',
        description: error?.response?.data?.message || 'An error occurred while publishing',
        variant: 'destructive',
      });
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <>
      <Header
        title="Create Automation"
        description="Build your marketing automation workflow with a visual flow builder"
      />
      <div className="flex flex-col h-[calc(100vh-4rem)]">
        <FlowControls
          status={status}
          onSave={handleSave}
          onPublish={handlePublish}
          onTest={() => toast({ title: 'Test mode', description: 'Test functionality coming soon' })}
          onPause={() => {}}
          isSaving={isSaving}
          isPublishing={isPublishing}
        />
        {showTemplates && templates.length > 0 ? (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold">Choose a Template</h2>
                <p className="text-muted-foreground">Start with a pre-built automation or build from scratch</p>
              </div>
              <Button variant="outline" onClick={() => setShowTemplates(false)}>
                Build from Scratch
              </Button>
            </div>
            <AutomationTemplates
              templates={templates}
              onSelectTemplate={handleTemplateSelect}
            />
          </div>
        ) : (
          <div className="flex flex-1 overflow-hidden">
          {/* Node Palette */}
          <div className="border-r border-border">
            <NodePalette onNodeSelect={handleNodeSelect} />
          </div>

          {/* Flow Canvas */}
          <div className="flex-1 relative">
            <FlowCanvas
              key={`canvas-${nodes.length}-${edges.length}`}
              initialNodes={nodes.map(node => ({
                id: node.id,
                type: (node.type || 'trigger') as NodeType,
                position: node.position,
                data: node.data,
              }))}
              initialEdges={edges.map(edge => ({
                id: edge.id,
                source: edge.source,
                target: edge.target,
                sourceHandle: edge.sourceHandle || undefined,
                targetHandle: edge.targetHandle || undefined,
              }))}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onConnect={handleConnect}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onNodesDelete={handleNodesDelete}
              onEdgesDelete={handleEdgesDelete}
            />
          </div>

          {/* Configuration Panel */}
          <div className="border-l border-border">
            {selectedNode ? (
              <NodeConfigPanel
                node={selectedNode as FlowNode}
                onClose={() => setSelectedNode(null)}
                onUpdate={handleNodeUpdate}
              />
            ) : (
              <Card className="w-80 h-full">
                <CardHeader>
                  <CardTitle>Automation Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Name *</Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="My Automation"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what this automation does..."
                      rows={4}
                    />
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
        )}
      </div>
    </>
  );
}

