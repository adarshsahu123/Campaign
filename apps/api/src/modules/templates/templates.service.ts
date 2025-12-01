import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { Prisma } from '@viziqo/database';

@Injectable()
export class TemplatesService {
  constructor(private readonly db: DatabaseService) {}

  async create(workspaceId: string, dto: CreateTemplateDto, userId: string): Promise<Prisma.TemplateGetPayload<{}>> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    return this.db.template.create({
      data: {
        workspaceId,
        name: dto.name,
        description: dto.description,
        channel: dto.channel,
        content: dto.content as Prisma.InputJsonValue,
        variables: dto.variables as Prisma.InputJsonValue,
        category: dto.category,
        industry: dto.industry,
        tags: dto.tags || [],
        isSystem: dto.isSystem ?? false,
        isActive: true,
        createdBy: userId,
      },
    });
  }

  async findAll(workspaceId: string, options?: {
    channel?: string;
    category?: string;
    search?: string;
  }): Promise<Prisma.TemplateGetPayload<{}>[]> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    const where: any = {
      workspaceId,
      isActive: true,
      ...(options?.channel && { channel: options.channel }),
      ...(options?.category && { category: options.category }),
      ...(options?.search && {
        OR: [
          { name: { contains: options.search } },
          { description: { contains: options.search } },
        ],
      }),
    };

    return this.db.template.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, workspaceId: string): Promise<Prisma.TemplateGetPayload<{}> | null> {
    const template = await this.db.template.findFirst({
      where: { id, workspaceId },
    });

    if (!template) {
      throw new NotFoundException('Template not found');
    }

    return template;
  }

  async update(id: string, workspaceId: string, dto: UpdateTemplateDto): Promise<Prisma.TemplateGetPayload<{}>> {
    const template = await this.db.template.findFirst({
      where: { id, workspaceId },
    });

    if (!template) {
      throw new NotFoundException('Template not found');
    }

    const updateData: Prisma.TemplateUpdateInput = {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.content !== undefined && { content: dto.content as Prisma.InputJsonValue }),
      ...(dto.variables !== undefined && { variables: dto.variables as Prisma.InputJsonValue }),
      ...(dto.category !== undefined && { category: dto.category }),
      ...(dto.industry !== undefined && { industry: dto.industry }),
      ...(dto.tags !== undefined && { tags: dto.tags }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
    };

    return this.db.template.update({
      where: { id },
      data: updateData,
    });
  }

  async delete(id: string, workspaceId: string): Promise<{ success: boolean }> {
    const template = await this.db.template.findFirst({
      where: { id, workspaceId },
    });

    if (!template) {
      throw new NotFoundException('Template not found');
    }

    // Soft delete by setting isActive to false
    await this.db.template.update({
      where: { id },
      data: { isActive: false },
    });

    return { success: true };
  }
}

