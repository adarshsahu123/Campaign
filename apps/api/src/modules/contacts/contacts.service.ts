import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { BulkImportContactsDto } from './dto/bulk-import-contacts.dto';
import { Prisma, Contact } from '@viziqo/database';
import { AutomationTriggerService } from '../automation/automation-trigger.service';

@Injectable()
export class ContactsService {
  constructor(
    private readonly db: DatabaseService,
    @Inject(forwardRef(() => AutomationTriggerService))
    private readonly automationTriggerService?: AutomationTriggerService,
  ) {}

  async create(workspaceId: string, dto: CreateContactDto): Promise<Prisma.ContactGetPayload<{}>> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    // Validate at least email or phone
    if (!dto.email && !dto.phone) {
      throw new BadRequestException('Either email or phone is required');
    }

    // Check for duplicates
    const existing = await this.db.contact.findFirst({
      where: {
        workspaceId,
        OR: [
          ...(dto.email ? [{ email: dto.email }] : []),
          ...(dto.phone ? [{ phone: dto.phone }] : []),
        ],
      },
    });

    if (existing) {
      throw new BadRequestException('Contact with this email or phone already exists');
    }

    // Generate unique key for deduplication
    const uniqueKey = dto.email || dto.phone;

    const contact = await this.db.contact.create({
      data: {
        workspaceId,
        email: dto.email,
        phone: dto.phone,
        firstName: dto.firstName,
        lastName: dto.lastName,
        company: dto.company,
        city: dto.city,
        state: dto.state,
        country: dto.country || 'India',
        tags: dto.tags || [],
        customFields: (dto.customFields || {}) as Prisma.InputJsonValue,
        consentEmail: dto.consentEmail ?? false,
        consentSMS: dto.consentSMS ?? false,
        consentWA: dto.consentWA ?? false,
        uniqueKey,
      },
    });

    // Trigger automation for contact created
    if (this.automationTriggerService) {
      this.automationTriggerService.handleContactCreated(contact.id, workspaceId).catch((err: any) => {
        console.error('Failed to trigger automation for contact created:', err);
      });
    }

    return contact;
  }

  async findAll(workspaceId: string, options: {
    page?: number;
    limit?: number;
    search?: string;
    tags?: string[];
    status?: string;
  }): Promise<{
    data: any[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    const { page = 1, limit = 25, search, tags, status } = options;
    const skip = (page - 1) * limit;

    const where: any = {
      workspaceId,
      ...(search && {
        OR: [
          { email: { contains: search } },
          { firstName: { contains: search } },
          { lastName: { contains: search } },
          { phone: { contains: search } },
          { company: { contains: search } },
        ],
      }),
      ...(tags && tags.length > 0 && {
        tags: { hasSome: tags },
      }),
      ...(status && { status }),
    };

    const [contacts, total] = await Promise.all([
      this.db.contact.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          phone: true,
          firstName: true,
          lastName: true,
          company: true,
          city: true,
          state: true,
          tags: true,
          status: true,
          consentEmail: true,
          consentSMS: true,
          consentWA: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.db.contact.count({ where }),
    ]);

    return {
      data: contacts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string, workspaceId: string): Promise<Prisma.ContactGetPayload<{
    include: {
      messages: true;
      events: true;
    };
  }> | null> {
    const contact = await this.db.contact.findFirst({
      where: { id, workspaceId },
      include: {
        messages: {
          take: 10,
          orderBy: { sentAt: 'desc' },
        },
        events: {
          take: 20,
          orderBy: { timestamp: 'desc' },
        },
      },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    return contact;
  }

  async update(id: string, workspaceId: string, dto: UpdateContactDto): Promise<Prisma.ContactGetPayload<{}>> {
    const contact = await this.db.contact.findFirst({
      where: { id, workspaceId },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    const updateData: Prisma.ContactUpdateInput = {
      ...(dto.email !== undefined && { email: dto.email }),
      ...(dto.phone !== undefined && { phone: dto.phone }),
      ...(dto.firstName !== undefined && { firstName: dto.firstName }),
      ...(dto.lastName !== undefined && { lastName: dto.lastName }),
      ...(dto.company !== undefined && { company: dto.company }),
      ...(dto.city !== undefined && { city: dto.city }),
      ...(dto.state !== undefined && { state: dto.state }),
      ...(dto.country !== undefined && { country: dto.country }),
      ...(dto.tags !== undefined && { tags: dto.tags }),
      ...(dto.customFields !== undefined && { customFields: dto.customFields as Prisma.InputJsonValue }),
      ...(dto.consentEmail !== undefined && { consentEmail: dto.consentEmail }),
      ...(dto.consentSMS !== undefined && { consentSMS: dto.consentSMS }),
      ...(dto.consentWA !== undefined && { consentWA: dto.consentWA }),
    };

    const updated = await this.db.contact.update({
      where: { id },
      data: updateData,
    });

    // Trigger automation for contact updated
    if (this.automationTriggerService) {
      this.automationTriggerService.handleContactUpdated(updated.id, workspaceId).catch((err: any) => {
        console.error('Failed to trigger automation for contact updated:', err);
      });
    }

    return updated;
  }

  async delete(id: string, workspaceId: string) {
    const contact = await this.db.contact.findFirst({
      where: { id, workspaceId },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    await this.db.contact.delete({
      where: { id },
    });

    return { success: true };
  }

  async bulkDelete(ids: string[], workspaceId: string) {
    await this.db.contact.deleteMany({
      where: {
        id: { in: ids },
        workspaceId,
      },
    });

    return { success: true, deleted: ids.length };
  }

  async addTags(id: string, workspaceId: string, tags: string[]): Promise<Prisma.ContactGetPayload<{}>> {
    const contact = await this.db.contact.findFirst({
      where: { id, workspaceId },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    const existingTags = contact.tags || [];
    const newTags = [...new Set([...existingTags, ...tags])];
    const addedTags = tags.filter((tag) => !existingTags.includes(tag));

    const updated = await this.db.contact.update({
      where: { id },
      data: { tags: newTags },
    });

    // Trigger automation for each tag added
    if (this.automationTriggerService && addedTags.length > 0) {
      for (const tagName of addedTags) {
        this.automationTriggerService.handleTagAdded(updated.id, workspaceId, tagName).catch((err: any) => {
          console.error(`Failed to trigger automation for tag added (${tagName}):`, err);
        });
      }
    }

    return updated;
  }

  async removeTags(id: string, workspaceId: string, tags: string[]): Promise<Prisma.ContactGetPayload<{}>> {
    const contact = await this.db.contact.findFirst({
      where: { id, workspaceId },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    const existingTags = contact.tags || [];
    const newTags = existingTags.filter((tag: string) => !tags.includes(tag));
    const removedTags = tags.filter((tag) => existingTags.includes(tag));

    const updated = await this.db.contact.update({
      where: { id },
      data: { tags: newTags },
    });

    // Trigger automation for each tag removed
    if (this.automationTriggerService && removedTags.length > 0) {
      for (const tagName of removedTags) {
        this.automationTriggerService.handleTagRemoved(updated.id, workspaceId, tagName).catch((err: any) => {
          console.error(`Failed to trigger automation for tag removed (${tagName}):`, err);
        });
      }
    }

    return updated;
  }

  async addTag(id: string, workspaceId: string, tag: string): Promise<Prisma.ContactGetPayload<{}>> {
    return this.addTags(id, workspaceId, [tag]);
  }

  /**
   * Find or create a contact (useful for form submissions, webhooks, etc.)
   */
  async findOrCreateContact(
    workspaceId: string,
    data: {
      email?: string;
      phone?: string;
      firstName?: string;
      lastName?: string;
      company?: string;
      city?: string;
      state?: string;
      country?: string;
      customFields?: Record<string, any>;
      source?: string;
      sourceDetails?: Record<string, any>;
      tags?: string[];
    },
  ): Promise<Prisma.ContactGetPayload<{}>> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    if (!data.email && !data.phone) {
      throw new BadRequestException('Either email or phone is required');
    }

    // Try to find existing contact
    const existing = await this.db.contact.findFirst({
      where: {
        workspaceId,
        OR: [
          ...(data.email ? [{ email: data.email }] : []),
          ...(data.phone ? [{ phone: data.phone }] : []),
        ],
      },
    });

    if (existing) {
      // Update existing contact with new data (merge)
      const updateData: any = {};
      if (data.firstName && !existing.firstName) updateData.firstName = data.firstName;
      if (data.lastName && !existing.lastName) updateData.lastName = data.lastName;
      if (data.company && !existing.company) updateData.company = data.company;
      if (data.city && !existing.city) updateData.city = data.city;
      if (data.state && !existing.state) updateData.state = data.state;
      if (data.country && !existing.country) updateData.country = data.country;
      if (data.email && !existing.email) updateData.email = data.email;
      if (data.phone && !existing.phone) updateData.phone = data.phone;

      // Merge custom fields
      if (data.customFields) {
        const existingCustomFields = (existing.customFields as Record<string, any>) || {};
        updateData.customFields = { ...existingCustomFields, ...data.customFields };
      }

      // Merge tags
      if (data.tags && data.tags.length > 0) {
        const existingTags = existing.tags || [];
        updateData.tags = [...new Set([...existingTags, ...data.tags])];
      }

      if (Object.keys(updateData).length > 0) {
        return this.db.contact.update({
          where: { id: existing.id },
          data: updateData,
        });
      }

      return existing;
    }

    // Create new contact
    const uniqueKey = data.email || data.phone;
    const customFields = data.customFields || {};
    if (data.sourceDetails) {
      customFields.sourceDetails = data.sourceDetails;
    }

    return this.create(workspaceId, {
      email: data.email,
      phone: data.phone,
      firstName: data.firstName,
      lastName: data.lastName,
      company: data.company,
      city: data.city,
      state: data.state,
      country: data.country || 'India',
      customFields,
      tags: data.tags || [],
      source: data.source,
    });
  }

  async getStats(workspaceId: string): Promise<{
    total: number;
    subscribed: number;
    unsubscribed: number;
    withEmail: number;
    withPhone: number;
    withTags: number;
  }> {
    const [total, subscribed, unsubscribed, withEmail, withPhone, withTags] = await Promise.all([
      this.db.contact.count({ where: { workspaceId } }),
      this.db.contact.count({ where: { workspaceId, status: 'ACTIVE' } }),
      this.db.contact.count({ where: { workspaceId, status: 'UNSUBSCRIBED' } }),
      this.db.contact.count({ where: { workspaceId, email: { not: null } } }),
      this.db.contact.count({ where: { workspaceId, phone: { not: null } } }),
      this.db.contact.count({
        where: {
          workspaceId,
          NOT: { tags: { equals: [] } },
        },
      }),
    ]);

    return { total, subscribed, unsubscribed, withEmail, withPhone, withTags };
  }

  async getAllTags(workspaceId: string): Promise<string[]> {
    const contacts = await this.db.contact.findMany({
      where: { workspaceId },
      select: { tags: true },
    });

    const allTags = new Set<string>();
    contacts.forEach((contact: Contact) => {
      contact.tags?.forEach((tag: string) => allTags.add(tag));
    });

    return Array.from(allTags).sort();
  }

  /**
   * Export contacts to CSV/Excel format
   */
  async exportContacts(
    workspaceId: string,
    options: {
      format?: 'csv' | 'xlsx';
      search?: string;
      tags?: string[];
      status?: string;
      fields?: string[];
    }
  ): Promise<{ data: any[]; headers: string[] }> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    const { format = 'csv', search, tags, status, fields } = options;

    // Build where clause (same as findAll)
    const where: any = {
      workspaceId,
      ...(search && {
        OR: [
          { email: { contains: search } },
          { firstName: { contains: search } },
          { lastName: { contains: search } },
          { phone: { contains: search } },
          { company: { contains: search } },
        ],
      }),
      ...(tags && tags.length > 0 && {
        tags: { hasSome: tags },
      }),
      ...(status && { status }),
    };

    // Get all contacts (no pagination for export)
    const contacts = await this.db.contact.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    // Default fields to export
    const defaultFields = [
      'email',
      'phone',
      'firstName',
      'lastName',
      'company',
      'city',
      'state',
      'country',
      'tags',
      'consentEmail',
      'consentSMS',
      'consentWA',
      'status',
      'createdAt',
    ];

    const exportFields = fields && fields.length > 0 ? fields : defaultFields;

    // Transform contacts to export format
    const exportData = contacts.map((contact: Contact) => {
      const row: any = {};
      
      exportFields.forEach((field) => {
        if (field === 'tags') {
          row[field] = (contact.tags || []).join('; ');
        } else if (field === 'createdAt') {
          row[field] = contact.createdAt ? new Date(contact.createdAt).toISOString() : '';
        } else {
          row[field] = (contact as any)[field] || '';
        }
      });

      return row;
    });

    return {
      data: exportData,
      headers: exportFields,
    };
  }

  /**
   * Bulk import contacts from CSV/Excel
   */
  async bulkImport(
    workspaceId: string,
    dto: BulkImportContactsDto,
  ): Promise<{
    success: number;
    failed: number;
    skipped: number;
    updated: number;
    errors: Array<{ row: number; contact: string; error: string }>;
  }> {
    if (!workspaceId) {
      throw new BadRequestException('workspaceId is required');
    }

    if (!dto.contacts || dto.contacts.length === 0) {
      throw new BadRequestException('No contacts provided for import');
    }

    const results = {
      success: 0,
      failed: 0,
      skipped: 0,
      updated: 0,
      errors: [] as Array<{ row: number; contact: string; error: string }>,
    };

    const skipDuplicates = dto.skipDuplicates ?? true;
    const updateDuplicates = dto.updateDuplicates ?? false;

    // Process contacts in batches for better performance
    const batchSize = 100;
    for (let i = 0; i < dto.contacts.length; i += batchSize) {
      const batch = dto.contacts.slice(i, i + batchSize);

      // Process batch in transaction for data consistency
      await this.db.$transaction(async (tx) => {
        for (let j = 0; j < batch.length; j++) {
          const contactDto = batch[j];
          const rowNumber = i + j + 1; // 1-indexed for user-friendly error messages
          const contactIdentifier = contactDto.email || contactDto.phone || `Row ${rowNumber}`;

          try {
            // Validate contact has at least email or phone
            if (!contactDto.email && !contactDto.phone) {
              results.failed++;
              results.errors.push({
                row: rowNumber,
                contact: contactIdentifier,
                error: 'Either email or phone is required',
              });
              continue;
            }

            // Check for existing contact
            const existing = await tx.contact.findFirst({
              where: {
                workspaceId,
                OR: [
                  ...(contactDto.email ? [{ email: contactDto.email }] : []),
                  ...(contactDto.phone ? [{ phone: contactDto.phone }] : []),
                ],
              },
            });

            if (existing) {
              if (updateDuplicates) {
                // Update existing contact
                await tx.contact.update({
                  where: { id: existing.id },
                  data: {
                    firstName: contactDto.firstName ?? existing.firstName,
                    lastName: contactDto.lastName ?? existing.lastName,
                    company: contactDto.company ?? existing.company,
                    city: contactDto.city ?? existing.city,
                    state: contactDto.state ?? existing.state,
                    country: contactDto.country ?? existing.country,
                    tags: contactDto.tags
                      ? [...new Set([...(existing.tags || []), ...contactDto.tags])]
                      : existing.tags,
                    customFields: {
                      ...((existing.customFields as Record<string, unknown>) || {}),
                      ...(contactDto.customFields || {}),
                    } as Prisma.InputJsonValue,
                    // Only update consent if explicitly provided
                    ...(contactDto.consentEmail !== undefined && { consentEmail: contactDto.consentEmail }),
                    ...(contactDto.consentSMS !== undefined && { consentSMS: contactDto.consentSMS }),
                    ...(contactDto.consentWA !== undefined && { consentWA: contactDto.consentWA }),
                  },
                });
                results.updated++;
              } else if (skipDuplicates) {
                // Skip duplicate
                results.skipped++;
              } else {
                // Fail on duplicate
                results.failed++;
                results.errors.push({
                  row: rowNumber,
                  contact: contactIdentifier,
                  error: 'Contact with this email or phone already exists',
                });
              }
              continue;
            }

            // Create new contact
            const uniqueKey = contactDto.email || contactDto.phone;
            await tx.contact.create({
              data: {
                workspaceId,
                email: contactDto.email,
                phone: contactDto.phone,
                firstName: contactDto.firstName,
                lastName: contactDto.lastName,
                company: contactDto.company,
                city: contactDto.city,
                state: contactDto.state,
                country: contactDto.country || 'India',
                tags: contactDto.tags || [],
                customFields: (contactDto.customFields || {}) as Prisma.InputJsonValue,
                consentEmail: contactDto.consentEmail ?? false,
                consentSMS: contactDto.consentSMS ?? false,
                consentWA: contactDto.consentWA ?? false,
                uniqueKey,
              },
            });

            results.success++;
          } catch (error: any) {
            results.failed++;
            results.errors.push({
              row: rowNumber,
              contact: contactIdentifier,
              error: error.message || 'Failed to import contact',
            });
          }
        }
      }); // End transaction
    }

    return results;
  }
}
