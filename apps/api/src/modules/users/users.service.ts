import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  async findById(id: string) {
    return this.db.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        role: true,
        avatar: true,
        twoFactorEnabled: true,
        emailVerified: true,
        createdAt: true,
      },
    });
  }

  async findByEmail(email: string) {
    return this.db.user.findFirst({
      where: { email: email.toLowerCase() },
    });
  }

  async updateProfile(userId: string, data: { firstName?: string; lastName?: string; phone?: string }) {
    return this.db.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
      },
    });
  }
}

