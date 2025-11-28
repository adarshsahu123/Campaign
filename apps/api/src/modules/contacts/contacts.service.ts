import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';

@Injectable()
export class ContactsService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(workspaceId: string, options: { page?: number; limit?: number; search?: string }) {
    const { page = 1, limit = 25, search } = options;
    const skip = (page - 1) * limit;

    const where = {
      workspaceId,
      ...(search && {
        OR: [
          { email: { contains: search, mode: 'insensitive' as const } },
          { firstName: { contains: search, mode: 'insensitive' as const } },
          { lastName: { contains: search, mode: 'insensitive' as const } },
          { phone: { contains: search } },
        ],
      }),
    };

    const [contacts, total] = await Promise.all([
      this.db.contact.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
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

  async getStats(workspaceId: string) {
    const [total, subscribed, unsubscribed] = await Promise.all([
      this.db.contact.count({ where: { workspaceId } }),
      this.db.contact.count({ where: { workspaceId, status: 'ACTIVE' } }),
      this.db.contact.count({ where: { workspaceId, status: 'UNSUBSCRIBED' } }),
    ]);

    return { total, subscribed, unsubscribed };
  }
}

