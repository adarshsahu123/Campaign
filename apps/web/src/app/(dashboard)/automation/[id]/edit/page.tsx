'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { FlowCanvas } from '@/components/automation/flow-builder/flow-canvas';
import { NodePalette } from '@/components/automation/flow-builder/node-palette';
import { FlowControls } from '@/components/automation/flow-builder/flow-controls';
import { NodeConfigPanel } from '@/components/automation/flow-builder/node-config-panel';
import { RunStatisticsOverlay } from '@/components/automation/flow-builder/run-statistics-overlay';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft } from 'lucide-react';
import type { Node, Edge, Connection } from 'reactflow';
import type { FlowNode, FlowEdge, Automation } from '@/components/automation/types';
import { AutomationStatus } from '@/components/automation/types';

// Simple UUID generator for client-side
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function EditAutomationPage() {
  const router = useRouter();
  const params = useParams();
  const automationId = params.id as string;
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const workspaceId = workspace?.id;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [configVersion, setConfigVersion] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPausing, setIsPausing] = useState(false);

  // Fetch automation
  const { data: automation, isLoading } = useQuery<Automation | null>({
    queryKey: ['automation', automationId, workspaceId],
    queryFn: async () => {
      if (!workspaceId || !automationId) return null;
      const response = await api.get<Automation>(`/automations/${automationId}?workspaceId=${workspaceId}`);
      return response;
    },
    enabled: !!workspaceId && !!automationId,
  });

  // Load automation data into state
  useEffect(() => {
    if (automation) {
      setName(automation.name || '');
      setDescription(automation.description || '');
      
      // Load graph nodes and edges
      if (automation.graph) {
        const graph = automation.graph as { nodes: any[]; edges: any[] };
        setNodes(graph.nodes || []);
        setEdges(graph.edges || []);
      }
    }
  }, [automation]);

  // Clean React Flow nodes/edges to match DTO structure
  const cleanGraph = useCallback((nodes: Node[], edges: Edge[]) => {
    const cleanedNodes = nodes.map((node) => {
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
          nodeType = 'trigger';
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

  const updateMutation = useMutation({
    mutationFn: async (data: {
      name: string;
      description?: string;
      graph: { nodes: any[]; edges: any[] };
      triggerType: string;
      status?: AutomationStatus;
    }) => {
      if (!workspaceId) {
        throw new Error('Workspace ID is required');
      }

      const cleanedGraph = cleanGraph(data.graph.nodes as Node[], data.graph.edges as Edge[]);
      const response = await api.patch<Automation>(`/automations/${automationId}`, {
        name: data.name,
        description: data.description,
        graph: cleanedGraph,
        triggerType: data.triggerType,
        ...(data.status && { status: data.status }),
      }, {
        params: { workspaceId },
      });

      // If status is ACTIVE (publishing), update it after update
      if (data.status === 'ACTIVE' && response?.id && workspaceId) {
        await api.patch(`/automations/${response.id}/status`, {
          status: AutomationStatus.ACTIVE,
        }, {
          params: { workspaceId },
        });
        return { ...response, status: 'ACTIVE' };
      }

      return response;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['automations', workspaceId] });
      queryClient.invalidateQueries({ queryKey: ['automation', automationId, workspaceId] });
      toast({
        title: 'Automation updated',
        description: 'Your automation has been saved successfully',
      });
      router.push('/automation');
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to update automation',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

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
    console.log('🔴🔴🔴 [EditPage] handleNodeUpdate TOP - ENTRY POINT');
    console.log('[EditPage] handleNodeUpdate called:', { nodeId, data });
    console.log('[EditPage] data.config:', (data as any).config);
    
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

    // Keep the config panel in sync: selectedNode is stored separately from nodes.
    setSelectedNode((prev) => {
      if (!prev || prev.id !== nodeId) {
        console.log('[EditPage] selectedNode mismatch, skipping update');
        return prev;
      }
      const prevData = (prev as any).data || {};
      const nextData = { ...prevData, ...data } as any;
      // Deep-merge config to avoid losing fields when config updates happen in quick succession.
      if (prevData.config || (data as any).config) {
        nextData.config = { ...(prevData.config || {}), ...(((data as any).config) || {}) };
      }
      console.log('[EditPage] BEFORE selectedNode.data.config:', prevData.config);
      console.log('[EditPage] AFTER selectedNode.data.config:', nextData.config);
      const updated = { ...prev, data: nextData } as any;
      console.log('[EditPage] Updated selectedNode:', updated);
      setConfigVersion(v => v + 1);
      return updated;
    });
  }, []);

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback((data: { item: any; position: { x: number; y: number } }) => {
    if (!data || !data.item) {
      return;
    }

    const validPosition = {
      x: Math.max(0, data.position.x),
      y: Math.max(0, data.position.y),
    };

    const newNode: Node = {
      id: generateUUID(),
      type: data.item.type as any,
      position: validPosition,
      data: {
        label: data.item.label,
        description: data.item.description,
        config: data.item.config || {},
      },
    };

    setNodes((nds) => [...nds, newNode]);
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
      await updateMutation.mutateAsync({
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

  // Status update mutation
  const statusMutation = useMutation({
    mutationFn: async (status: 'ACTIVE' | 'PAUSED') => {
      if (!workspaceId || !automationId) throw new Error('Workspace ID and Automation ID are required');
      return api.patch(`/automations/${automationId}/status?workspaceId=${workspaceId}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation', automationId, workspaceId] });
      toast({
        title: 'Status updated',
        description: 'Automation status has been updated successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to update status',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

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
      await updateMutation.mutateAsync({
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

  const handlePause = async () => {
    if (!automationId || !workspaceId) {
      toast({
        title: 'Error',
        description: 'Missing automation or workspace ID',
        variant: 'destructive',
      });
      return;
    }

    setIsPausing(true);
    try {
      await statusMutation.mutateAsync('PAUSED');
    } catch (error) {
      // Error handling is done in the mutation
    } finally {
      setIsPausing(false);
    }
  };

  const handleResume = async () => {
    if (!automationId || !workspaceId) {
      toast({
        title: 'Error',
        description: 'Missing automation or workspace ID',
        variant: 'destructive',
      });
      return;
    }

    setIsPublishing(true);
    try {
      await statusMutation.mutateAsync('ACTIVE');
    } catch (error) {
      // Error handling is done in the mutation
    } finally {
      setIsPublishing(false);
    }
  };

  if (isLoading) {
    return (
      <>
        <Header
          title="Edit Automation"
          description="Update your marketing automation workflow"
        />
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">Loading automation...</div>
        </div>
      </>
    );
  }

  if (!automation) {
    return (
      <>
        <Header
          title="Edit Automation"
          description="Update your marketing automation workflow"
        />
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">Automation not found</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Header
        title="Edit Automation"
        description="Update your marketing automation workflow"
      />
      <div className="p-6 flex items-center space-x-2">
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </div>
      <div className="flex flex-col h-[calc(100vh-4rem)]">
        <FlowControls
          status={automation.status}
          onSave={handleSave}
          onPublish={automation.status === 'PAUSED' ? handleResume : handlePublish}
          onTest={() => toast({ title: 'Test mode', description: 'Test functionality coming soon' })}
          onPause={handlePause}
          isSaving={isSaving}
          isPublishing={isPublishing}
          isPausing={isPausing}
        />
        <div className="flex flex-1 overflow-hidden">
          {/* Node Palette */}
          <div className="border-r border-border">
            <NodePalette onNodeSelect={handleNodeSelect} />
          </div>

          {/* Flow Canvas */}
          <div className="flex-1 relative">
            <FlowCanvas
              key={`canvas-${nodes.length}-${edges.length}`}
              initialNodes={nodes as FlowNode[]}
              initialEdges={edges as FlowEdge[]}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onConnect={handleConnect}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onNodesDelete={handleNodesDelete}
              onEdgesDelete={handleEdgesDelete}
            />
            {automationId && <RunStatisticsOverlay automationId={automationId} />}
          </div>

          {/* Configuration Panel */}
          <div className="border-l border-border">
            {selectedNode ? (
              <NodeConfigPanel
                node={selectedNode as FlowNode}
                onClose={() => setSelectedNode(null)}
                onUpdate={(nodeId, data) => {
                  console.log('🟢🟢🟢 [EditPage] onUpdate wrapper called', { nodeId, data });
                  handleNodeUpdate(nodeId, data);
                }}
                onDelete={handleNodeDelete}
              />
            ) : (
              <Card className="w-80 h-full">
                <CardHeader>
                  <CardTitle className="text-lg">Automation Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="automation-name">Name *</Label>
                    <Input
                      id="automation-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="My Automation"
                    />
                  </div>
                  <div>
                    <Label htmlFor="automation-description">Description</Label>
                    <Textarea
                      id="automation-description"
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
      </div>
    </>
  );
}


