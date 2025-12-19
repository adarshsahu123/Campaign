'use client';

import React, { useCallback, useMemo, useRef } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  Connection,
  addEdge,
  useNodesState,
  useEdgesState,
  NodeTypes,
  EdgeTypes,
  Panel,
  ReactFlowInstance,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { TriggerNode } from './nodes/trigger-node';
import { ActionNode } from './nodes/action-node';
import { DelayNode } from './nodes/delay-node';
import { BranchNode } from './nodes/branch-node';
import type { FlowNode, FlowEdge } from '../types';

interface FlowCanvasProps {
  initialNodes?: FlowNode[];
  initialEdges?: FlowEdge[];
  onNodesChange?: (nodes: Node[]) => void;
  onEdgesChange?: (edges: Edge[]) => void;
  onConnect?: (connection: Connection) => void;
  onDragOver?: (event: React.DragEvent) => void;
  onDrop?: (data: { item: any; position: { x: number; y: number } }) => void;
  onNodesDelete?: (nodeIds: string[]) => void;
  onEdgesDelete?: (edgeIds: string[]) => void;
  readonly?: boolean;
}

// Define nodeTypes outside component to avoid recreation on every render
// This is a constant that never changes, so it's safe to define outside
const nodeTypes: NodeTypes = {
  trigger: TriggerNode,
  action: ActionNode,
  delay: DelayNode,
  branch: BranchNode,
} as const;

export function FlowCanvas({
  initialNodes = [],
  initialEdges = [],
  onNodesChange,
  onEdgesChange,
  onConnect,
  onDragOver,
  onDrop,
  onNodesDelete,
  onEdgesDelete,
  readonly = false,
}: FlowCanvasProps) {
  const [nodes, setNodes, onNodesChangeInternal] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChangeInternal] = useEdgesState(initialEdges);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [reactFlowInstance, setReactFlowInstance] = React.useState<ReactFlowInstance | null>(null);

  // Memoize nodeTypes to prevent React Flow warning
  const memoizedNodeTypes = React.useMemo(() => nodeTypes, []);

  // Track if we're syncing to prevent calling onNodesChange during sync
  const isSyncingRef = React.useRef(false);

  // Sync nodes and edges when initialNodes/initialEdges change (only when nodes are added/removed)
  React.useEffect(() => {
    // Compare by IDs to avoid unnecessary updates
    const currentIds = new Set(nodes.map(n => n.id));
    const newIds = new Set(initialNodes.map(n => n.id));
    const hasNewNodes = initialNodes.some(n => !currentIds.has(n.id));
    const hasRemovedNodes = nodes.some(n => !newIds.has(n.id));
    
    if (hasNewNodes || hasRemovedNodes || initialNodes.length !== nodes.length) {
      isSyncingRef.current = true;
      setNodes(initialNodes);
      // Reset sync flag after state update
      setTimeout(() => {
        isSyncingRef.current = false;
      }, 0);
    }
  }, [initialNodes.length, initialNodes.map(n => n.id).join(','), setNodes, nodes]);

  React.useEffect(() => {
    // Compare by IDs to avoid unnecessary updates
    const currentIds = new Set(edges.map(e => e.id));
    const newIds = new Set(initialEdges.map(e => e.id));
    const hasNewEdges = initialEdges.some(e => !currentIds.has(e.id));
    const hasRemovedEdges = edges.some(e => !newIds.has(e.id));
    
    if (hasNewEdges || hasRemovedEdges || initialEdges.length !== edges.length) {
      isSyncingRef.current = true;
      setEdges(initialEdges);
      // Reset sync flag after state update
      setTimeout(() => {
        isSyncingRef.current = false;
      }, 0);
    }
  }, [initialEdges.length, initialEdges.map(e => e.id).join(','), setEdges, edges]);

  const handleNodesChange = useCallback(
    (changes: any) => {
      onNodesChangeInternal(changes);
      // Apply changes to internal state
      setNodes((nds) => {
        const updated = nds.map((node) => {
          const change = changes.find((c: any) => c.id === node.id);
          if (change) {
            return { ...node, ...change };
          }
          return node;
        });
        
        // Notify parent asynchronously to avoid render cycle issues
        if (onNodesChange && !isSyncingRef.current) {
          setTimeout(() => {
            if (!isSyncingRef.current) {
              onNodesChange(updated);
            }
          }, 0);
        }
        
        return updated;
      });
    },
    [onNodesChangeInternal, setNodes, onNodesChange]
  );

  const handleEdgesChange = useCallback(
    (changes: any) => {
      onEdgesChangeInternal(changes);
      // Apply changes to internal state
      setEdges((eds) => {
        const updated = eds.map((edge) => {
          const change = changes.find((c: any) => c.id === edge.id);
          return change ? { ...edge, ...change } : edge;
        });
        
        // Notify parent asynchronously to avoid render cycle issues
        if (onEdgesChange && !isSyncingRef.current) {
          setTimeout(() => {
            if (!isSyncingRef.current) {
              onEdgesChange(updated);
            }
          }, 0);
        }
        
        return updated;
      });
    },
    [onEdgesChangeInternal, setEdges, onEdgesChange]
  );

  const handleConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) => addEdge(params, eds));
      if (onConnect) {
        onConnect(params);
      }
    },
    [setEdges, onConnect]
  );

  const handleDragOverInternal = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      if (onDragOver) {
        onDragOver(event);
      }
    },
    [onDragOver]
  );

  const handleDropInternal = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();

      const itemData = event.dataTransfer.getData('application/reactflow');
      console.log('Drop event:', { itemData, hasInstance: !!reactFlowInstance, hasWrapper: !!reactFlowWrapper.current });
      
      if (!itemData) {
        console.warn('No item data in drop event');
        return;
      }

      if (!reactFlowInstance || !reactFlowWrapper.current) {
        console.warn('React Flow not initialized or wrapper missing');
        return;
      }

      try {
        const item = JSON.parse(itemData);
        console.log('Parsed item:', item);
        
        // Get the position relative to the React Flow viewport
        const reactFlowBounds = reactFlowWrapper.current.getBoundingClientRect();
        const position = reactFlowInstance.screenToFlowPosition({
          x: event.clientX - reactFlowBounds.left,
          y: event.clientY - reactFlowBounds.top,
        });

        console.log('Calculated position:', position);

        // Call onDrop with item and position
        if (onDrop) {
          onDrop({
            item,
            position,
          });
        } else {
          console.warn('onDrop handler not provided');
        }
      } catch (error) {
        console.error('Error handling drop:', error);
      }
    },
    [reactFlowInstance, onDrop]
  );

  return (
    <div 
      ref={reactFlowWrapper}
      className="w-full h-full bg-muted/30"
      onDragOver={handleDragOverInternal}
      onDrop={handleDropInternal}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={handleConnect}
        onInit={setReactFlowInstance}
        nodeTypes={memoizedNodeTypes}
        fitView
        nodesDraggable={!readonly}
        nodesConnectable={!readonly}
        elementsSelectable={!readonly}
        className="bg-background"
        deleteKeyCode="Delete"
        multiSelectionKeyCode="Shift"
        onNodesDelete={onNodesDelete ? (nodes) => {
          const nodeIds = nodes.map(n => n.id);
          onNodesDelete(nodeIds);
        } : undefined}
        onEdgesDelete={onEdgesDelete ? (edges) => {
          const edgeIds = edges.map(e => e.id);
          onEdgesDelete(edgeIds);
        } : undefined}
      >
        <Background 
          variant={"dots" as any}
          gap={20} 
          size={1}
          className="opacity-30"
        />
        <Controls 
          className="bg-card border border-border rounded-lg shadow-lg"
          showInteractive={false}
        />
        <Panel position="top-right" className="m-4">
          <div className="bg-card/95 backdrop-blur-sm border border-border rounded-lg p-3 shadow-lg">
            <div className="text-xs text-muted-foreground space-y-1">
              <div className="font-semibold text-foreground mb-2">Keyboard Shortcuts</div>
              <div>• <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs">Delete</kbd> - Delete selected</div>
              <div>• <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs">Shift</kbd> + Click - Multi-select</div>
              <div>• Drag nodes to reposition</div>
            </div>
          </div>
        </Panel>
        <MiniMap
          nodeColor={(node) => {
            switch (node.type) {
              case 'trigger':
                return '#8b5cf6';
              case 'action':
                return '#3b82f6';
              case 'delay':
                return '#f59e0b';
              case 'branch':
                return '#10b981';
              default:
                return '#6b7280';
            }
          }}
          className="bg-card border border-border rounded-lg shadow-lg"
          maskColor="rgba(0, 0, 0, 0.1)"
        />
        {initialNodes.length === 0 && (
          <Panel position="top-center" className="mt-8">
            <div className="bg-card border border-border rounded-lg p-6 shadow-lg max-w-md text-center">
              <p className="text-sm text-muted-foreground mb-2">
                Start building your automation by dragging a <strong>Trigger</strong> node from the palette
              </p>
              <p className="text-xs text-muted-foreground">
                Available triggers: New Contact, Tag Added, Date Match, or Webhook
              </p>
            </div>
          </Panel>
        )}
        {initialNodes.length > 0 && !initialNodes.some((n) => {
          // Check if node is a trigger by type or by checking if it has triggerType in config
          return n.type === 'trigger' || (n.data?.config as any)?.triggerType;
        }) && (
          <Panel position="top-center" className="mt-8">
            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 shadow-lg max-w-md text-center">
              <p className="text-sm text-amber-800 dark:text-amber-200 font-medium mb-1">
                ⚠️ Trigger Required
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Add a trigger node to start your automation flow
              </p>
            </div>
          </Panel>
        )}
      </ReactFlow>
    </div>
  );
}

