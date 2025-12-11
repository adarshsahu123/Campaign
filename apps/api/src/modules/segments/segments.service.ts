import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { CreateSegmentDto, SegmentRule, SegmentCondition } from './dto/create-segment.dto';
import { UpdateSegmentDto } from './dto/update-segment.dto';
import { Prisma } from '@viziqo/database';

@Injectable()
export class SegmentsService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * Evaluate a single rule against a contact
   */
  private evaluateRule(rule: SegmentRule, contact: any): boolean {
    const { field, operator, value } = rule;

    switch (operator) {
      case 'equals':
        return (contact[field] || '') === (value || '');
      
      case 'notEquals':
        return (contact[field] || '') !== (value || '');
      
      case 'contains':
        const fieldValue = String(contact[field] || '').toLowerCase();
        return fieldValue.includes(String(value || '').toLowerCase());
      
      case 'notContains':
        const fieldValue2 = String(contact[field] || '').toLowerCase();
        return !fieldValue2.includes(String(value || '').toLowerCase());
      
      case 'exists':
        return contact[field] != null && contact[field] !== '';
      
      case 'notExists':
        return contact[field] == null || contact[field] === '';
      
      case 'in':
        return Array.isArray(value) && value.includes(contact[field]);
      
      case 'notIn':
        return Array.isArray(value) && !value.includes(contact[field]);
      
      case 'hasTag':
        const tags = contact.tags || [];
        return tags.includes(value);
      
      case 'notHasTag':
        const tags2 = contact.tags || [];
        return !tags2.includes(value);
      
      case 'hasAnyTag':
        const tags3 = contact.tags || [];
        return Array.isArray(value) && value.some((tag: string) => tags3.includes(tag));
      
      case 'hasAllTags':
        const tags4 = contact.tags || [];
        return Array.isArray(value) && value.every((tag: string) => tags4.includes(tag));
      
      case 'greaterThan':
        return Number(contact[field] || 0) > Number(value || 0);
      
      case 'lessThan':
        return Number(contact[field] || 0) < Number(value || 0);
      
      default:
        return false;
    }
  }

  /**
   * Evaluate a condition (can be nested)
   */
  private evaluateCondition(condition: SegmentCondition | SegmentRule, contact: any): boolean {
    // If it's a simple rule, evaluate it
    if ('field' in condition && 'operator' in condition) {
      return this.evaluateRule(condition as SegmentRule, contact);
    }

    // If it's a condition with rules array
    const cond = condition as SegmentCondition;
    if (!cond.rules || cond.rules.length === 0) {
      return true;
    }

    const results = cond.rules.map((rule) => this.evaluateCondition(rule, contact));

    if (cond.operator === 'AND') {
      return results.every((r) => r === true);
    } else if (cond.operator === 'OR') {
      return results.some((r) => r === true);
    }

    return false;
  }

  /**
   * Convert segment rules to Prisma where clause
   * This is more efficient for large datasets
   */
  private rulesToPrismaWhere(rules: SegmentCondition | SegmentRule, workspaceId: string): any {
    const where: any = { workspaceId };

    // For now, we'll use the evaluation method for complex rules
    // In production, you might want to convert to Prisma where clauses
    // This is a simplified version
    return where;
  }

  /**
   * Evaluate segment and get matching contacts
   */
  async evaluateSegment(segmentId: string, workspaceId: string): Promise<string[]> {
    const segment = await this.db.segment.findFirst({
      where: { id: segmentId, workspaceId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    console.log('[Segments] Evaluating segment:', {
      id: segment.id,
      name: segment.name,
      rules: JSON.stringify(segment.rules),
    });

    // Get all contacts in workspace
    const contacts = await this.db.contact.findMany({
      where: { workspaceId },
    });
    
    console.log('[Segments] Total contacts in workspace:', contacts.length);

    // Evaluate rules against each contact
    const matchingContactIds: string[] = [];
    const rules = segment.rules as any;

    for (const contact of contacts) {
      const matches = this.evaluateCondition(rules, contact);
      if (matches) {
        matchingContactIds.push(contact.id);
      }
    }
    
    console.log('[Segments] Matching contacts:', matchingContactIds.length);

    return matchingContactIds;
  }

  /**
   * Get count of contacts matching segment
   */
  async getSegmentCount(segmentId: string, workspaceId: string): Promise<number> {
    const contactIds = await this.evaluateSegment(segmentId, workspaceId);
    return contactIds.length;
  }

  /**
   * Create a new segment
   */
  async create(workspaceId: string, dto: CreateSegmentDto): Promise<Prisma.SegmentGetPayload<{}>> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    // Validate rules structure
    if (!dto.rules) {
      throw new BadRequestException('Rules are required');
    }

    // Evaluate segment to get initial count
    const segment = await this.db.segment.create({
      data: {
        workspaceId,
        name: dto.name,
        description: dto.description,
        rules: JSON.parse(JSON.stringify(dto.rules)) as Prisma.InputJsonValue,
        isDynamic: dto.isDynamic ?? true,
        cachedCount: 0,
      },
    });

    // Calculate and update count
    const count = await this.getSegmentCount(segment.id, workspaceId);
    await this.db.segment.update({
      where: { id: segment.id },
      data: { cachedCount: count, lastCountedAt: new Date() },
    });

    return this.db.segment.findUniqueOrThrow({ where: { id: segment.id } });
  }

  /**
   * Get all segments with pagination
   */
  async findAll(
    workspaceId: string,
    page: number = 1,
    limit: number = 25,
    search?: string,
  ): Promise<{
    data: Prisma.SegmentGetPayload<{}>[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = { workspaceId };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
      ];
    }

    // Get total count
    const total = await this.db.segment.count({ where });

    // Get paginated data
    const data = await this.db.segment.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get segment by ID
   */
  async findOne(id: string, workspaceId: string): Promise<Prisma.SegmentGetPayload<{}>> {
    const segment = await this.db.segment.findFirst({
      where: { id, workspaceId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    return segment;
  }

  /**
   * Update segment
   */
  async update(
    id: string,
    workspaceId: string,
    dto: UpdateSegmentDto
  ): Promise<Prisma.SegmentGetPayload<{}>> {
    const segment = await this.db.segment.findFirst({
      where: { id, workspaceId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    const updateData: Prisma.SegmentUpdateInput = {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.rules !== undefined && { rules: JSON.parse(JSON.stringify(dto.rules)) as Prisma.InputJsonValue }),
      ...(dto.isDynamic !== undefined && { isDynamic: dto.isDynamic }),
    };

    const updated = await this.db.segment.update({
      where: { id },
      data: updateData,
    });

    // Recalculate count if rules changed
    if (dto.rules) {
      const count = await this.getSegmentCount(id, workspaceId);
      await this.db.segment.update({
        where: { id },
        data: { cachedCount: count, lastCountedAt: new Date() },
      });
    }

    return this.db.segment.findUniqueOrThrow({ where: { id } });
  }

  /**
   * Delete segment
   */
  async delete(id: string, workspaceId: string): Promise<{ success: boolean }> {
    const segment = await this.db.segment.findFirst({
      where: { id, workspaceId },
    });

    if (!segment) {
      throw new NotFoundException('Segment not found');
    }

    await this.db.segment.delete({
      where: { id },
    });

    return { success: true };
  }

  /**
   * Preview segment (get sample contacts)
   */
  async preview(
    segmentId: string,
    workspaceId: string,
    limit: number = 10
  ): Promise<{ contacts: any[]; total: number }> {
    console.log('[Segments] Preview called:', { segmentId, workspaceId, limit });
    
    const contactIds = await this.evaluateSegment(segmentId, workspaceId);
    const total = contactIds.length;
    
    console.log('[Segments] Matching contact IDs:', contactIds.length);

    const contacts = await this.db.contact.findMany({
      where: {
        id: { in: contactIds.slice(0, limit) },
        workspaceId,
      },
      select: {
        id: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        company: true,
        tags: true,
      },
    });
    
    console.log('[Segments] Fetched contacts:', contacts.length);

    return { contacts, total };
  }
}

