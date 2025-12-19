import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { Prisma, AutomationTrigger, AutomationStatus } from '@viziqo/database';
import { CreateAutomationDto } from './dto/create-automation.dto';
import { UpdateAutomationDto } from './dto/update-automation.dto';

@Injectable()
export class AutomationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('AutomationService');
  }

  async create(workspaceId: string, dto: CreateAutomationDto, userId: string) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    // Validate graph has at least one trigger node
    const triggerNode = dto.graph.nodes.find((n) => n.type === 'trigger');
    if (!triggerNode) {
      throw new BadRequestException('Automation must have at least one trigger node');
    }

    // Validate graph structure
    this.validateGraph(dto.graph);

    // Verify workspace exists
    const workspaceExists = await this.db.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true },
    });

    if (!workspaceExists) {
      throw new BadRequestException(`Workspace with ID ${workspaceId} not found`);
    }

    const automation = await this.db.automation.create({
      data: {
        workspaceId,
        name: dto.name,
        description: dto.description,
        graph: dto.graph as unknown as Prisma.InputJsonValue,
        triggerType: dto.triggerType,
        triggerConfig: dto.triggerConfig as Prisma.InputJsonValue,
        status: 'DRAFT',
        version: 1,
        createdBy: userId,
      },
    });

    // Fetch workspace separately if needed
    const workspace = await this.db.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true },
    });

    this.logger.log(`Automation created: ${automation.id} by user ${userId}`);

    // Return automation with workspace info
    return {
      ...automation,
      workspace: workspace || null,
    };
  }

  async findAll(workspaceId: string) {
    return this.db.automation.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  async findOne(id: string, workspaceId: string) {
    const automation = await this.db.automation.findFirst({
      where: { id, workspaceId },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
        runs: {
          take: 10,
          orderBy: { startedAt: 'desc' },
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
        },
      },
    });

    if (!automation) {
      throw new NotFoundException('Automation not found');
    }

    return automation;
  }

  async update(id: string, workspaceId: string, dto: UpdateAutomationDto, userId: string) {
    const automation = await this.findOne(id, workspaceId);

    // If updating graph, validate it
    if (dto.graph) {
      this.validateGraph(dto.graph);
    }

    // If publishing, validate automation is ready
    if (dto.status === 'ACTIVE') {
      this.validateAutomationReady(automation);
    }

    const updateData: Prisma.AutomationUpdateInput = {
      ...(dto.name && { name: dto.name }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.graph && { graph: dto.graph as unknown as Prisma.InputJsonValue }),
      ...(dto.triggerType && { triggerType: dto.triggerType }),
      ...(dto.triggerConfig && { triggerConfig: dto.triggerConfig as Prisma.InputJsonValue }),
      ...(dto.status && { status: dto.status }),
    };

    // If graph changed, increment version
    if (dto.graph) {
      updateData.version = { increment: 1 };
      if (dto.status === 'ACTIVE') {
        updateData.publishedAt = new Date();
      }
    }

    const updated = await this.db.automation.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Automation updated: ${id} by user ${userId}`);

    return updated;
  }

  async updateStatus(id: string, workspaceId: string, status: AutomationStatus, userId: string) {
    const automation = await this.findOne(id, workspaceId);

    if (status === 'ACTIVE') {
      this.validateAutomationReady(automation);
    }

    const updateData: Prisma.AutomationUpdateInput = {
      status,
      ...(status === 'ACTIVE' && { publishedAt: new Date() }),
    };

    const updated = await this.db.automation.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Automation status updated: ${id} to ${status} by user ${userId}`);

    return updated;
  }

  async duplicate(id: string, workspaceId: string, userId: string) {
    const automation = await this.findOne(id, workspaceId);

    const duplicated = await this.db.automation.create({
      data: {
        workspaceId,
        name: `${automation.name} (Copy)`,
        description: automation.description,
        graph: automation.graph as Prisma.InputJsonValue,
        triggerType: automation.triggerType,
        triggerConfig: automation.triggerConfig as Prisma.InputJsonValue,
        status: 'DRAFT',
        version: 1,
        createdBy: userId,
      },
    });

    this.logger.log(`Automation duplicated: ${id} -> ${duplicated.id} by user ${userId}`);

    return duplicated;
  }

  async delete(id: string, workspaceId: string, userId: string) {
    const automation = await this.findOne(id, workspaceId);

    if (automation.status === 'ACTIVE') {
      throw new ConflictException('Cannot delete active automation. Please pause it first.');
    }

    await this.db.automation.delete({
      where: { id },
    });

    this.logger.log(`Automation deleted: ${id} by user ${userId}`);

    return { success: true };
  }

  private validateGraph(graph: { nodes: any[]; edges: any[] }) {
    if (!graph.nodes || graph.nodes.length === 0) {
      throw new BadRequestException('Graph must have at least one node');
    }

    // Check for trigger node
    const triggerNode = graph.nodes.find((n) => n.type === 'trigger');
    if (!triggerNode) {
      throw new BadRequestException('Graph must have at least one trigger node');
    }

    // Validate all edges reference existing nodes
    const nodeIds = new Set(graph.nodes.map((n) => n.id));
    for (const edge of graph.edges) {
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
        throw new BadRequestException('Edge references non-existent node');
      }
    }
  }

  private validateAutomationReady(automation: any) {
    const graph = automation.graph as { nodes: any[]; edges: any[] };
    
    if (!graph || !graph.nodes || graph.nodes.length === 0) {
      throw new BadRequestException('Automation must have a valid flow before publishing');
    }

    // Check for at least one action node
    const hasAction = graph.nodes.some((n) => n.type === 'action');
    if (!hasAction) {
      throw new BadRequestException('Automation must have at least one action before publishing');
    }
  }
}

