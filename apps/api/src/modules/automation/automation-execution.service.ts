import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { AutomationRunStatus } from '@viziqo/database';
import { AutomationActionService } from './services/automation-action.service';

@Injectable()
export class AutomationExecutionService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
    private readonly actionService: AutomationActionService,
    @InjectQueue('automation') private readonly automationQueue: Queue,
  ) {
    this.logger.setContext('AutomationExecutionService');
  }

  /**
   * Start a new automation run for a contact
   */
  async startRun(automationId: string, contactId: string, context?: Record<string, any>) {
    const automation = await this.db.automation.findUnique({
      where: { id: automationId },
    });

    if (!automation) {
      throw new Error(`Automation ${automationId} not found`);
    }

    if (automation.status !== 'ACTIVE') {
      this.logger.warn(`Automation ${automationId} is not active, skipping run`);
      return null;
    }

    // Check if contact already has an active run for this automation
    const existingRun = await this.db.automationRun.findFirst({
      where: {
        automationId,
        contactId,
        status: { in: ['RUNNING', 'WAITING'] },
      },
    });

    if (existingRun) {
      this.logger.warn(`Contact ${contactId} already has an active run for automation ${automationId}`);
      return existingRun;
    }

    // Create new run
    const run = await this.db.automationRun.create({
      data: {
        automationId,
        contactId,
        status: 'RUNNING',
        context: context as any,
        currentNodeId: null, // Will be set when processing starts
      },
    });

    // Update automation stats
    await this.db.automation.update({
      where: { id: automationId },
      data: {
        totalRuns: { increment: 1 },
        activeRuns: { increment: 1 },
      },
    });

    // Queue the first step
    await this.automationQueue.add('execute-step', {
      runId: run.id,
      automationId,
      contactId,
      nodeId: null, // Start from trigger
    });

    this.logger.log(`Started automation run ${run.id} for contact ${contactId}`);

    return run;
  }

  /**
   * Execute a single step in the automation flow
   */
  async executeStep(runId: string, nodeId: string | null = null) {
    const run = await this.db.automationRun.findUnique({
      where: { id: runId },
      include: {
        automation: true,
        contact: true,
      },
    });

    if (!run) {
      throw new Error(`Run ${runId} not found`);
    }

    if (run.status !== 'RUNNING' && run.status !== 'WAITING') {
      this.logger.warn(`Run ${runId} is not in a runnable state: ${run.status}`);
      return;
    }

    const graph = run.automation.graph as { nodes: any[]; edges: any[] };
    const nodes = graph.nodes;
    const edges = graph.edges;

    // Find current node (or trigger node if starting)
    const currentNode = nodeId
      ? nodes.find((n) => n.id === nodeId)
      : nodes.find((n) => n.type === 'trigger');

    if (!currentNode) {
      await this.completeRun(runId, 'FAILED', 'Current node not found');
      return;
    }

    try {
      // Update current node in run
      await this.db.automationRun.update({
        where: { id: runId },
        data: { currentNodeId: currentNode.id },
      });

      // Execute the node
      await this.executeNode(run, currentNode, nodes, edges);

      // Find next nodes (handle branch routing)
      let nextNodeIds: string[] = [];
      
      if (currentNode.type === 'branch') {
        // Evaluate branch and get appropriate path
        const branchResult = await this.evaluateBranch(run, currentNode);
        nextNodeIds = edges
          .filter((e) => {
            if (e.source !== currentNode.id) return false;
            // Route to 'true' path if condition is true, 'false' path if false
            if (branchResult && e.sourceHandle === 'true') return true;
            if (!branchResult && e.sourceHandle === 'false') return true;
            return false;
          })
          .map((e) => e.target);
      } else {
        // Regular flow - get all next nodes
        nextNodeIds = this.getNextNodes(currentNode.id, edges);
        this.logger.log(`🔄 Found ${nextNodeIds.length} next nodes from ${currentNode.id}: [${nextNodeIds.join(', ')}]`);
      }

      if (nextNodeIds.length === 0) {
        // No more nodes from this path
        this.logger.log(`🏁 Path from ${currentNode.id} finished`);
        
        // Check if there are pending jobs for this run in the queue
        // If there are, don't complete the run yet (parallel branches still executing)
        const pendingJobs = await this.automationQueue.getJobs(['waiting', 'active']);
        const hasPendingSteps = pendingJobs.some((job: any) => 
          job.data?.runId === runId && job.data?.nodeId !== currentNode.id
        );
        
        if (hasPendingSteps) {
          this.logger.log(`⏸️ Run ${runId} continues (other parallel branches still executing)`);
          return; // Don't complete yet
        }
        
        // No pending jobs, safe to complete
        this.logger.log(`✅ All paths finished, completing run ${runId}`);
        await this.completeRun(runId, 'COMPLETED');
      } else {
        // Queue next steps
        this.logger.log(`📤 Queueing ${nextNodeIds.length} next steps for run ${runId}`);
        for (const nextNodeId of nextNodeIds) {
          const nextNode = nodes.find((n) => n.id === nextNodeId);
          if (nextNode) {
            this.logger.log(`  → Queueing node ${nextNodeId} (${nextNode.type}) - ${nextNode.data?.label || 'No label'}`);
            if (nextNode.type === 'delay') {
              // Schedule delay
              await this.scheduleDelay(runId, nextNodeId, nextNode);
            } else {
              // Execute immediately
              await this.automationQueue.add('execute-step', {
                runId,
                automationId: run.automationId,
                contactId: run.contactId,
                nodeId: nextNodeId,
              });
            }
          } else {
            this.logger.warn(`⚠️ Next node ${nextNodeId} not found in nodes array`);
          }
        }
        this.logger.log(`✅ Queued all ${nextNodeIds.length} next steps for run ${runId}`);
      }
    } catch (error: any) {
      this.logger.error(`Error executing node ${currentNode.id} in run ${runId}: ${error.message}`, error.stack);
      
      // Retry logic for transient errors
      const retryableErrors = ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'];
      const isRetryable = retryableErrors.some((errCode) => error.code === errCode || error.message.includes(errCode));
      
      if (isRetryable) {
        // Get retry count from run context
        const retryCount = (run.context as any)?.retryCount || 0;
        const maxRetries = 3;
        
        if (retryCount < maxRetries) {
          this.logger.log(`Retrying node ${currentNode.id} in run ${runId} (attempt ${retryCount + 1}/${maxRetries})`);
          
          // Update retry count
          await this.db.automationRun.update({
            where: { id: runId },
            data: {
              context: {
                ...(run.context || {}),
                retryCount: retryCount + 1,
              } as any,
            },
          });
          
          // Retry after delay (exponential backoff)
          const delayMs = Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s
          await this.automationQueue.add(
            'execute-step',
            {
              runId,
              automationId: run.automationId,
              contactId: run.contactId,
              nodeId: currentNode.id,
            },
            {
              delay: delayMs,
            },
          );
          return;
        }
      }
      
      // Non-retryable error or max retries reached
      await this.completeRun(runId, 'FAILED', error.message, currentNode.id);
    }
  }

  /**
   * Execute a single node
   */
  private async executeNode(
    run: any,
    node: any,
    allNodes: any[],
    edges: any[],
  ) {
    this.logger.log(`🎯 Executing node ${node.id} (${node.type}) - ${node.data?.label || 'No label'} in run ${run.id}`);

    switch (node.type) {
      case 'trigger':
        // Trigger nodes are just entry points, no action needed
        break;

      case 'action':
        await this.actionService.executeAction(run, node);
        break;

      case 'branch':
        // Branch nodes evaluate conditions and route to appropriate path
        // The routing is handled in executeStep by filtering edges
        await this.evaluateBranch(run, node);
        break;

      case 'delay':
        // Delay is handled by scheduleDelay
        break;

      default:
        this.logger.warn(`Unknown node type: ${node.type}`);
    }
  }

  /**
   * Evaluate a branch condition
   */
  private async evaluateBranch(run: any, node: any): Promise<boolean> {
    // Update current node in run
    await this.db.automationRun.update({
      where: { id: run.id },
      data: { currentNodeId: node.id },
    });
    const condition = node.data.config?.condition;
    const contact = run.contact;

    switch (condition) {
      case 'has_tag': {
        const tagName = node.data.config?.tagName;
        if (!tagName) {
          this.logger.warn(`Branch condition 'has_tag' requires tagName`);
          return false;
        }
        // Fetch contact with tags
        const contactWithTags = await this.db.contact.findUnique({
          where: { id: contact.id },
          select: { tags: true },
        });
        const tags = contactWithTags?.tags || [];
        return tags.includes(tagName);
      }

      case 'field_equals': {
        const field = node.data.config?.field;
        const value = node.data.config?.value;
        if (!field) {
          this.logger.warn(`Branch condition 'field_equals' requires field`);
          return false;
        }
        // Support nested fields (e.g., customFields.fieldName)
        if (field.includes('.')) {
          const [parent, child] = field.split('.');
          if (parent === 'customFields' && contact.customFields) {
            const customFields = contact.customFields as Record<string, any>;
            return customFields[child] === value;
          }
        }
        return (contact as any)[field] === value;
      }

      case 'opened_campaign': {
        const campaignId = node.data.config?.campaignId;
        if (!campaignId) {
          this.logger.warn(`Branch condition 'opened_campaign' requires campaignId`);
          return false;
        }
        // Check if contact has opened this campaign (via Message table)
        const message = await this.db.message.findFirst({
          where: {
            contactId: contact.id,
            campaignId: campaignId,
            openedAt: { not: null },
          },
        });
        return !!message;
      }

      case 'clicked_campaign': {
        const campaignId = node.data.config?.campaignId;
        if (!campaignId) {
          this.logger.warn(`Branch condition 'clicked_campaign' requires campaignId`);
          return false;
        }
        // Check if contact has clicked this campaign (via Message table)
        const message = await this.db.message.findFirst({
          where: {
            contactId: contact.id,
            campaignId: campaignId,
            clickedAt: { not: null },
          },
        });
        return !!message;
      }

      case 'field_contains': {
        const field = node.data.config?.field;
        const value = node.data.config?.value;
        if (!field || !value) {
          this.logger.warn(`Branch condition 'field_contains' requires field and value`);
          return false;
        }
        const fieldValue = String((contact as any)[field] || '');
        return fieldValue.toLowerCase().includes(String(value).toLowerCase());
      }

      case 'field_greater_than': {
        const field = node.data.config?.field;
        const value = node.data.config?.value;
        if (!field || value === undefined) {
          this.logger.warn(`Branch condition 'field_greater_than' requires field and value`);
          return false;
        }
        const fieldValue = Number((contact as any)[field]);
        return !isNaN(fieldValue) && fieldValue > Number(value);
      }

      case 'field_less_than': {
        const field = node.data.config?.field;
        const value = node.data.config?.value;
        if (!field || value === undefined) {
          this.logger.warn(`Branch condition 'field_less_than' requires field and value`);
          return false;
        }
        const fieldValue = Number((contact as any)[field]);
        return !isNaN(fieldValue) && fieldValue < Number(value);
      }

      default:
        this.logger.warn(`Unknown branch condition: ${condition}`);
        return false;
    }
  }

  /**
   * Get next nodes from current node
   */
  private getNextNodes(nodeId: string, edges: any[]): string[] {
    const nextNodes = edges
      .filter((e) => e.source === nodeId)
      .map((e) => e.target);
    
    this.logger.log(`🔍 getNextNodes(${nodeId}): Found ${nextNodes.length} edges -> [${nextNodes.join(', ')}]`);
    
    return nextNodes;
  }

  /**
   * Schedule a delay
   */
  private async scheduleDelay(runId: string, nodeId: string, node: any) {
    const durationValue = node.data.config?.durationValue || 1;
    const durationUnit = node.data.config?.durationUnit || 'days';

    // Calculate delay in milliseconds
    const delayMs = this.calculateDelay(durationValue, durationUnit);

    // Update run status to WAITING
    await this.db.automationRun.update({
      where: { id: runId },
      data: {
        status: 'WAITING',
        currentNodeId: nodeId,
        pausedUntil: new Date(Date.now() + delayMs),
      },
    });

    // Schedule job to resume after delay
    await this.automationQueue.add(
      'execute-step',
      {
        runId,
        nodeId,
      },
      {
        delay: delayMs,
      },
    );

    this.logger.log(`Scheduled delay for run ${runId}: ${durationValue} ${durationUnit}`);
  }

  /**
   * Calculate delay in milliseconds
   */
  private calculateDelay(value: number, unit: string): number {
    const multipliers: Record<string, number> = {
      minutes: 60 * 1000,
      hours: 60 * 60 * 1000,
      days: 24 * 60 * 60 * 1000,
      weeks: 7 * 24 * 60 * 60 * 1000,
    };

    return value * (multipliers[unit] || multipliers.days);
  }

  /**
   * Complete a run
   */
  private async completeRun(
    runId: string,
    status: AutomationRunStatus,
    errorMessage?: string,
    errorNodeId?: string,
  ) {
    const updateData: any = {
      status,
      completedAt: new Date(),
    };

    if (errorMessage) {
      updateData.errorMessage = errorMessage;
      updateData.errorNodeId = errorNodeId;
    }

    await this.db.automationRun.update({
      where: { id: runId },
      data: updateData,
    });

    // Update automation stats
    const run = await this.db.automationRun.findUnique({
      where: { id: runId },
      select: { automationId: true },
    });

    if (run) {
      await this.db.automation.update({
        where: { id: run.automationId },
        data: {
          activeRuns: { decrement: 1 },
          ...(status === 'COMPLETED' && { completedRuns: { increment: 1 } }),
        },
      });
    }

    this.logger.log(`Completed automation run ${runId} with status ${status}`);
  }

  /**
   * Get run statistics for an automation
   */
  async getRunStats(automationId: string) {
    const [total, completed, failed, running, waiting] = await Promise.all([
      this.db.automationRun.count({ where: { automationId } }),
      this.db.automationRun.count({ where: { automationId, status: 'COMPLETED' } }),
      this.db.automationRun.count({ where: { automationId, status: 'FAILED' } }),
      this.db.automationRun.count({ where: { automationId, status: 'RUNNING' } }),
      this.db.automationRun.count({ where: { automationId, status: 'WAITING' } }),
    ]);

    // Get average completion time (sample last 100 completed runs for performance)
    // Note: COMPLETED runs should always have both startedAt and completedAt set
    const completedRuns = await this.db.automationRun.findMany({
      where: {
        automationId,
        status: 'COMPLETED',
      },
      select: {
        startedAt: true,
        completedAt: true,
      },
      orderBy: { completedAt: 'desc' }, // Most recent first
      take: 100, // Sample last 100 runs
    });

    // Filter out any runs that somehow don't have both timestamps (shouldn't happen for COMPLETED)
    const validRuns = completedRuns.filter(
      (run: { startedAt: Date | null; completedAt: Date | null }) => run.startedAt && run.completedAt,
    );

    const avgDuration = validRuns.length > 0
      ? validRuns.reduce((sum: number, run: any) => {
          const duration = run.completedAt!.getTime() - run.startedAt!.getTime();
          return sum + duration;
        }, 0) / validRuns.length
      : 0;

    return {
      total,
      completed,
      failed,
      running,
      waiting,
      successRate: total > 0 ? (completed / total) * 100 : 0,
      averageDurationMs: avgDuration,
    };
  }

  /**
   * Get runs for an automation with pagination
   */
  async getRuns(automationId: string, options: { limit: number; offset: number }) {
    const runs = await this.db.automationRun.findMany({
      where: { automationId },
      include: {
        contact: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { startedAt: 'desc' },
      take: options.limit,
      skip: options.offset,
    });

    const total = await this.db.automationRun.count({ where: { automationId } });

    return {
      runs,
      pagination: {
        total,
        limit: options.limit,
        offset: options.offset,
        hasMore: options.offset + options.limit < total,
      },
    };
  }
}

