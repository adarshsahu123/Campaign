'use client';

import { useState, useCallback } from 'react';
import type { Node, Edge, Connection } from 'reactflow';
import type { FlowNode } from '@/components/automation/types';

// Simple UUID generator for client-side
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

interface UseAutomationFlowOptions {
  initialNodes?: Node[];
  initialEdges?: Edge[];
}

/**
 * Shared hook for automation flow builder logic
 * Used by both NEW and EDIT automation pages
 */
export function useAutomationFlow(options: UseAutomationFlowOptions = {}) {
  const [nodes, setNodes] = useState<Node[]>(options.initialNodes || []);
  const [edges, setEdges] = useState<Edge[]>(options.initialEdges || []);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);

  // Node selection handler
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

  // Edge changes handler
  const handleEdgesChange = useCallback((changes: any) => {
    setEdges((eds) => {
      return eds.map((edge) => {
        const change = changes.find((c: any) => c.id === edge.id);
        return change ? { ...edge, ...change } : edge;
      });
    });
  }, []);

  // Connect nodes
  const handleConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target) {
      console.warn('Invalid connection:', connection);
      return;
    }
    setEdges((eds) => [...eds, { ...connection, id: generateUUID(), source: connection.source!, target: connection.target! }]);
  }, []);

  // Update node data with deep merge for config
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

  // Delete single node
  const handleNodeDelete = useCallback((nodeId: string) => {
    setNodes((nds) => nds.filter((node) => node.id !== nodeId));
    setEdges((eds) => eds.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
    if (selectedNode?.id === nodeId) {
      setSelectedNode(null);
    }
  }, [selectedNode]);

  // Delete multiple nodes
  const handleNodesDelete = useCallback((nodeIds: string[]) => {
    setNodes((nds) => nds.filter((node) => !nodeIds.includes(node.id)));
    setEdges((eds) => eds.filter((edge) => !nodeIds.includes(edge.source) && !nodeIds.includes(edge.target)));
    if (selectedNode && nodeIds.includes(selectedNode.id)) {
      setSelectedNode(null);
    }
  }, [selectedNode]);

  // Delete edges
  const handleEdgesDelete = useCallback((edgeIds: string[]) => {
    setEdges((eds) => eds.filter((edge) => !edgeIds.includes(edge.id)));
  }, []);

  // Handle drag over
  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  // Handle drop
  const handleDrop = useCallback((data: { item: any; position: { x: number; y: number } }) => {
    if (!data || !data.item) {
      console.warn('Invalid drop data:', data);
      return;
    }

    // Ensure position is valid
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

  // Close config panel
  const closeConfigPanel = useCallback(() => {
    setSelectedNode(null);
  }, []);

  // Reset flow (useful for template selection)
  const resetFlow = useCallback((newNodes: Node[], newEdges: Edge[]) => {
    setNodes(newNodes);
    setEdges(newEdges);
    setSelectedNode(null);
  }, []);

  return {
    // State
    nodes,
    edges,
    selectedNode,
    
    // Setters (for external use like template loading)
    setNodes,
    setEdges,
    setSelectedNode,
    
    // Handlers
    handleNodesChange,
    handleEdgesChange,
    handleConnect,
    handleNodeUpdate,
    handleNodeDelete,
    handleNodesDelete,
    handleEdgesDelete,
    handleDragOver,
    handleDrop,
    closeConfigPanel,
    resetFlow,
  };
}

