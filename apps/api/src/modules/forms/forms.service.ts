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
        createContacts: dto.createContacts ?? true,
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
    const forms = await this.db.form.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      include: {
        formSubmissions: {
          select: { data: true },
        },
      },
    });

    // Calculate real submission count (excluding view records)
    return forms.map((form: typeof forms[0]) => {
      const realSubmissionCount = form.formSubmissions.filter((sub: { data: unknown }) => {
        const data = sub.data as Record<string, any>;
        return !data?.isView;
      }).length;

      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { formSubmissions, ...formWithoutSubmissions } = form;
      return {
        ...formWithoutSubmissions,
        _count: { formSubmissions: realSubmissionCount },
      };
    });
  }

  async findOne(id: string, workspaceId: string) {
    const form = await this.db.form.findFirst({
      where: { id, workspaceId },
      include: {
        formSubmissions: {
          select: { data: true },
        },
      },
    });

    if (!form) {
      throw new NotFoundException(`Form with ID ${id} not found`);
    }

    // Calculate real submission count (excluding view records)
    const realSubmissionCount = form.formSubmissions.filter((sub: { data: unknown }) => {
      const data = sub.data as Record<string, any>;
      return !data?.isView;
    }).length;

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { formSubmissions, ...formWithoutSubmissions } = form;
    return {
      ...formWithoutSubmissions,
      _count: { formSubmissions: realSubmissionCount },
    };
  }

  async findBySlug(slug: string, workspaceId?: string, ip?: string, userAgent?: string) {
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

    // Track unique views using IP + User Agent hash
    if (ip && ip !== 'unknown') {
      const viewKey = `${form.id}:${ip}:${userAgent?.substring(0, 50) || ''}`;
      const viewHash = Buffer.from(viewKey).toString('base64').substring(0, 64);
      
      // Check if this visitor already viewed (within last 24 hours using data field)
      const existingView = await this.db.formSubmission.findFirst({
        where: {
          formId: form.id,
          data: {
            path: ['viewHash'],
            equals: viewHash,
          },
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
          },
        },
      });

      if (!existingView) {
        // Create a view record (using submission with isView flag)
        await this.db.formSubmission.create({
          data: {
            formId: form.id,
            data: { viewHash, isView: true, ip, userAgent: userAgent?.substring(0, 200) },
          },
        });

        // Increment unique view count
        await this.db.form.update({
          where: { id: form.id },
          data: { views: { increment: 1 } },
        });
      }
    }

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
        createContacts: dto.createContacts,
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

    // Extract contact info from submission data based on field types and labels
    let email: string | undefined;
    let phone: string | undefined;
    let firstName: string | undefined;
    let lastName: string | undefined;
    let fullName: string | undefined;

    for (const field of fields) {
      const value = data[field.id];
      if (!value) continue;

      // Match by field type
      if (field.type === 'email') {
        email = value;
      }
      if (field.type === 'phone') {
        phone = value;
      }

      // Match name fields by label (case-insensitive)
      const label = (field.label || '').toLowerCase();
      if (field.type === 'text') {
        if (label.includes('first') && label.includes('name')) {
          firstName = value;
        } else if (label.includes('last') && label.includes('name')) {
          lastName = value;
        } else if (label === 'name' || label === 'full name' || label === 'your name') {
          fullName = value;
        }
      }
    }

    // If we have a full name but no first/last, split it
    if (fullName && !firstName && !lastName) {
      const parts = fullName.trim().split(/\s+/);
      firstName = parts[0];
      lastName = parts.slice(1).join(' ') || undefined;
    }

    // Find or create contact (only if createContacts is enabled, defaults to true)
    let contactId: string | undefined;
    const shouldCreateContacts = form.createContacts !== false; // Default to true if not set
    
    if (shouldCreateContacts && (email || phone)) {
      try {
        const contact = await this.contactsService.findOrCreateContact(
          form.workspaceId,
          {
            email,
            phone,
            firstName,
            lastName,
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

    // Get all submissions and filter out view-only records in memory
    // (Prisma JSON path filtering with NOT doesn't work well when key doesn't exist)
    const allSubmissions = await this.db.formSubmission.findMany({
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
    });

    // Filter out view-only records (those with isView: true in data)
    const realSubmissions = allSubmissions.filter((sub: typeof allSubmissions[0]) => {
      const data = sub.data as Record<string, any>;
      return !data?.isView;
    });

    // Apply pagination
    const paginatedSubmissions = realSubmissions.slice(offset, offset + limit);

    return {
      submissions: paginatedSubmissions,
      total: realSubmissions.length,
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

  /**
   * Create a contact from an existing form submission
   */
  async createContactFromSubmission(submissionId: string, workspaceId: string) {
    const submission = await this.db.formSubmission.findUnique({
      where: { id: submissionId },
      include: {
        form: {
          select: {
            id: true,
            name: true,
            workspaceId: true,
            fields: true,
            autoTags: true,
          },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    if (submission.form.workspaceId !== workspaceId) {
      throw new BadRequestException('Submission does not belong to this workspace');
    }

    if (submission.contactId) {
      throw new BadRequestException('This submission already has a contact');
    }

    const data = submission.data as Record<string, any>;
    const fields = submission.form.fields as any[];

    // Extract contact info from submission data
    let email: string | undefined;
    let phone: string | undefined;
    let firstName: string | undefined;
    let lastName: string | undefined;
    let fullName: string | undefined;

    for (const field of fields) {
      const value = data[field.id];
      if (!value) continue;

      if (field.type === 'email') {
        email = value;
      }
      if (field.type === 'phone') {
        phone = value;
      }

      const label = (field.label || '').toLowerCase();
      if (field.type === 'text') {
        if (label.includes('first') && label.includes('name')) {
          firstName = value;
        } else if (label.includes('last') && label.includes('name')) {
          lastName = value;
        } else if (label === 'name' || label === 'full name' || label === 'your name') {
          fullName = value;
        }
      }
    }

    if (fullName && !firstName && !lastName) {
      const parts = fullName.trim().split(/\s+/);
      firstName = parts[0];
      lastName = parts.slice(1).join(' ') || undefined;
    }

    if (!email && !phone) {
      throw new BadRequestException('Cannot create contact: no email or phone found in submission');
    }

    // Create the contact
    const contact = await this.contactsService.findOrCreateContact(
      workspaceId,
      {
        email,
        phone,
        firstName,
        lastName,
        source: 'form',
        sourceDetails: { formId: submission.form.id, formName: submission.form.name },
      },
    );

    // Apply auto-tags
    if (submission.form.autoTags && submission.form.autoTags.length > 0) {
      for (const tag of submission.form.autoTags) {
        if (!contact.tags.includes(tag)) {
          await this.contactsService.addTag(contact.id, workspaceId, tag);
        }
      }
    }

    // Link submission to contact
    await this.db.formSubmission.update({
      where: { id: submissionId },
      data: { contactId: contact.id },
    });

    this.logger.log(`Contact created from submission: ${contact.id} (submission: ${submissionId})`);

    return {
      success: true,
      contact: {
        id: contact.id,
        email: contact.email,
        phone: contact.phone,
        firstName: contact.firstName,
        lastName: contact.lastName,
      },
    };
  }
}

