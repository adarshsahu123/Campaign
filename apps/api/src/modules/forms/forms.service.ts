import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { CreateFormDto } from './dto/create-form.dto';
import { UpdateFormDto } from './dto/update-form.dto';
import { Prisma } from '@viziqo/database';
import { AutomationTriggerService } from '../automation/automation-trigger.service';
import { ContactsService } from '../contacts/contacts.service';

@Injectable()
export class FormsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
    private readonly automationTriggerService: AutomationTriggerService,
    private readonly contactsService: ContactsService,
  ) {
    this.logger.setContext('FormsService');
  }

  async create(workspaceId: string, dto: CreateFormDto, userId: string) {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    // Generate slug if not provided
    let slug = dto.slug || this.generateSlug(dto.name);
    
    // Ensure slug is unique within workspace
    slug = await this.ensureUniqueSlug(workspaceId, slug);

    // Validate fields
    if (!dto.fields || dto.fields.length === 0) {
      throw new BadRequestException('Form must have at least one field');
    }

    // Validate field types
    const validFieldTypes = ['text', 'email', 'phone', 'textarea', 'select', 'checkbox', 'radio', 'number', 'date'];
    for (const field of dto.fields) {
      if (!validFieldTypes.includes(field.type)) {
        throw new BadRequestException(`Invalid field type: ${field.type}`);
      }
      if (!field.id || !field.label) {
        throw new BadRequestException('Each field must have an id and label');
      }
    }

    const form = await this.db.form.create({
      data: {
        workspaceId,
        name: dto.name,
        description: dto.description,
        fields: dto.fields as unknown as Prisma.InputJsonValue,
        styles: (dto.styles || {}) as Prisma.InputJsonValue,
        successMessage: dto.successMessage || 'Thank you for your submission!',
        redirectUrl: dto.redirectUrl,
        autoTags: dto.autoTags || [],
        automationId: dto.automationId,
        slug,
        isPublished: dto.isPublished || false,
      },
    });

    this.logger.log(`Form created: ${form.id} (${form.name})`);
    return form;
  }

  async findAll(workspaceId: string) {
    return this.db.form.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            formSubmissions: true,
          },
        },
      },
    });
  }

  async findOne(id: string, workspaceId: string) {
    const form = await this.db.form.findFirst({
      where: { id, workspaceId },
      include: {
        _count: {
          select: {
            formSubmissions: true,
          },
        },
      },
    });

    if (!form) {
      throw new NotFoundException(`Form with ID ${id} not found`);
    }

    return form;
  }

  async findBySlug(slug: string, workspaceId?: string) {
    const where: Prisma.FormWhereInput = { slug, isPublished: true };
    if (workspaceId) {
      where.workspaceId = workspaceId;
    }

    const form = await this.db.form.findFirst({
      where,
    });

    if (!form) {
      throw new NotFoundException(`Form with slug ${slug} not found`);
    }

    // Increment view count
    await this.db.form.update({
      where: { id: form.id },
      data: { views: { increment: 1 } },
    });

    return form;
  }

  async update(id: string, workspaceId: string, dto: UpdateFormDto, userId: string) {
    const form = await this.findOne(id, workspaceId);

    // If slug is being updated, ensure it's unique
    let slug = dto.slug || form.slug;
    if (dto.slug && dto.slug !== form.slug) {
      slug = await this.ensureUniqueSlug(workspaceId, dto.slug, id);
    }

    // Validate fields if provided
    if (dto.fields) {
      if (dto.fields.length === 0) {
        throw new BadRequestException('Form must have at least one field');
      }

      const validFieldTypes = ['text', 'email', 'phone', 'textarea', 'select', 'checkbox', 'radio', 'number', 'date'];
      for (const field of dto.fields) {
        if (!validFieldTypes.includes(field.type)) {
          throw new BadRequestException(`Invalid field type: ${field.type}`);
        }
        if (!field.id || !field.label) {
          throw new BadRequestException('Each field must have an id and label');
        }
      }
    }

    const updatedForm = await this.db.form.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        fields: dto.fields ? (dto.fields as unknown as Prisma.InputJsonValue) : undefined,
        styles: dto.styles ? (dto.styles as Prisma.InputJsonValue) : undefined,
        successMessage: dto.successMessage,
        redirectUrl: dto.redirectUrl,
        autoTags: dto.autoTags,
        automationId: dto.automationId,
        slug,
        isPublished: dto.isPublished,
      },
    });

    this.logger.log(`Form updated: ${updatedForm.id}`);
    return updatedForm;
  }

  async delete(id: string, workspaceId: string) {
    await this.findOne(id, workspaceId);
    await this.db.form.delete({ where: { id } });
    this.logger.log(`Form deleted: ${id}`);
    return { success: true };
  }

  async submitForm(
    formId: string,
    data: Record<string, any>,
    metadata?: { ipAddress?: string; userAgent?: string; referrer?: string },
  ) {
    const form = await this.db.form.findUnique({
      where: { id: formId },
    });

    if (!form) {
      throw new NotFoundException(`Form with ID ${formId} not found`);
    }

    if (!form.isPublished) {
      throw new BadRequestException('Form is not published');
    }

    // Validate submission data against form fields
    const fields = form.fields as any[];
    const fieldMap = new Map(fields.map((f) => [f.id, f]));

    for (const field of fields) {
      if (field.required && !data[field.id]) {
        throw new BadRequestException(`Field ${field.label} is required`);
      }

      // Basic validation
      if (data[field.id]) {
        if (field.type === 'email' && !this.isValidEmail(data[field.id])) {
          throw new BadRequestException(`Invalid email format for ${field.label}`);
        }
        if (field.type === 'phone' && !this.isValidPhone(data[field.id])) {
          throw new BadRequestException(`Invalid phone format for ${field.label}`);
        }
        if (field.type === 'number' && isNaN(Number(data[field.id]))) {
          throw new BadRequestException(`Invalid number format for ${field.label}`);
        }
      }
    }

    // Extract email and phone from submission data
    let email: string | undefined;
    let phone: string | undefined;

    for (const field of fields) {
      if (field.type === 'email' && data[field.id]) {
        email = data[field.id];
      }
      if (field.type === 'phone' && data[field.id]) {
        phone = data[field.id];
      }
    }

    // Find or create contact
    let contactId: string | undefined;
    if (email || phone) {
      try {
        const contact = await this.contactsService.findOrCreateContact(
          form.workspaceId,
          {
            email,
            phone,
            firstName: data.firstName || data['first-name'] || data['first_name'],
            lastName: data.lastName || data['last-name'] || data['last_name'],
            source: 'form',
            sourceDetails: { formId: form.id, formName: form.name },
          },
        );
        contactId = contact.id;

        // Apply auto-tags
        if (form.autoTags && form.autoTags.length > 0) {
          for (const tag of form.autoTags) {
            if (!contact.tags.includes(tag)) {
              await this.contactsService.addTag(contact.id, form.workspaceId, tag);
            }
          }
        }

        // Trigger automation if configured
        if (form.automationId) {
          try {
            await this.automationTriggerService.triggerManually(form.automationId, contact.id, {
              event: 'form.submitted',
              formId: form.id,
              formName: form.name,
              submissionData: data,
            });
          } catch (error: any) {
            this.logger.warn(`Failed to trigger automation ${form.automationId}: ${error.message}`);
          }
        }
      } catch (error: any) {
        this.logger.warn(`Failed to create/link contact: ${error.message}`);
      }
    }

    // Create submission
    const submission = await this.db.formSubmission.create({
      data: {
        formId: form.id,
        contactId,
        data: data as Prisma.InputJsonValue,
        ipAddress: metadata?.ipAddress,
        userAgent: metadata?.userAgent,
        referrer: metadata?.referrer,
      },
    });

    // Increment submission count
    await this.db.form.update({
      where: { id: form.id },
      data: { submissions: { increment: 1 } },
    });

    this.logger.log(`Form submission created: ${submission.id} for form ${form.id}`);

    return {
      submission,
      success: true,
      successMessage: form.successMessage,
      redirectUrl: form.redirectUrl,
    };
  }

  async getSubmissions(formId: string, workspaceId: string, limit = 50, offset = 0) {
    // Verify form belongs to workspace
    await this.findOne(formId, workspaceId);

    const submissions = await this.db.formSubmission.findMany({
      where: { formId },
      include: {
        contact: {
          select: {
            id: true,
            email: true,
            phone: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });

    const total = await this.db.formSubmission.count({
      where: { formId },
    });

    return {
      submissions,
      total,
      limit,
      offset,
    };
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private async ensureUniqueSlug(workspaceId: string, slug: string, excludeId?: string): Promise<string> {
    let uniqueSlug = slug;
    let counter = 1;

    while (true) {
      const existing = await this.db.form.findFirst({
        where: {
          workspaceId,
          slug: uniqueSlug,
          ...(excludeId && { id: { not: excludeId } }),
        },
      });

      if (!existing) {
        return uniqueSlug;
      }

      uniqueSlug = `${slug}-${counter}`;
      counter++;
    }
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  private isValidPhone(phone: string): boolean {
    // Basic phone validation - accepts digits, spaces, dashes, parentheses, plus
    return /^[\d\s\-+()]+$/.test(phone) && phone.replace(/\D/g, '').length >= 10;
  }
}

