import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { Prisma } from '@viziqo/database';
import * as fs from 'fs';
import * as path from 'path';

// Trigger reload: Updated templates with correct field names (buttonText, buttonUrl, buttonColor)

interface SystemTemplate {
  name: string;
  category: string;
  description: string;
  thumbnail: string;
  subject: string;
  blocks: any[];
}

@Injectable()
export class TemplatesService {
  private systemTemplates: SystemTemplate[] = [];

  constructor(private readonly db: DatabaseService) {
    this.loadSystemTemplates();
  }

  /**
   * Load system templates from JSON file
   */
  private loadSystemTemplates(): void {
    try {
      const cwd = process.cwd();
      console.log('[TemplatesService] Current working directory:', cwd);
      
      // Try multiple possible paths
      const possiblePaths = [
        path.join(cwd, 'packages/database/seed-data/email-templates.json'),
        path.join(cwd, '../../packages/database/seed-data/email-templates.json'),
        path.join(cwd, '../../../packages/database/seed-data/email-templates.json'),
      ];
      
      let fileContent: string | null = null;
      let successPath: string | null = null;
      
      for (const templatesPath of possiblePaths) {
        try {
          console.log('[TemplatesService] Trying path:', templatesPath);
          if (fs.existsSync(templatesPath)) {
            fileContent = fs.readFileSync(templatesPath, 'utf-8');
            successPath = templatesPath;
            break;
          }
        } catch (err) {
          // Try next path
        }
      }
      
      if (fileContent) {
        this.systemTemplates = JSON.parse(fileContent);
        console.log(`[TemplatesService] ✅ Loaded ${this.systemTemplates.length} system templates from: ${successPath}`);
      } else {
        console.error('[TemplatesService] ❌ Could not find email-templates.json in any expected location');
        console.error('[TemplatesService] Tried paths:', possiblePaths);
        this.systemTemplates = [];
      }
    } catch (error) {
      console.error('[TemplatesService] ❌ Failed to load system templates:', error);
      this.systemTemplates = [];
    }
  }

  /**
   * Get system templates (pre-built templates)
   */
  async getSystemTemplates(options?: {
    category?: string;
    search?: string;
  }): Promise<SystemTemplate[]> {
    let templates = [...this.systemTemplates];

    // Filter by category
    if (options?.category) {
      templates = templates.filter((t: SystemTemplate) => t.category === options.category);
    }

    // Filter by search
    if (options?.search) {
      const searchLower = options.search.toLowerCase();
      templates = templates.filter((t: SystemTemplate) => 
        t.name.toLowerCase().includes(searchLower) ||
        t.description.toLowerCase().includes(searchLower)
      );
    }

    return templates;
  }

  /**
   * Get all template categories
   */
  async getCategories(): Promise<string[]> {
    const categories = new Set<string>();
    
    // Add system template categories
    this.systemTemplates.forEach((t: SystemTemplate) => categories.add(t.category));
    
    // Could also add user template categories from DB here
    // const userCategories = await this.db.template.findMany({
    //   where: { isActive: true },
    //   select: { category: true },
    //   distinct: ['category'],
    // });
    
    return Array.from(categories).sort();
  }

  /**
   * Get a specific system template by name
   */
  async getSystemTemplateByName(name: string): Promise<SystemTemplate | null> {
    const template = this.systemTemplates.find((t: SystemTemplate) => t.name === name);
    
    if (!template) {
      throw new NotFoundException(`System template '${name}' not found`);
    }
    
    return template;
  }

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

