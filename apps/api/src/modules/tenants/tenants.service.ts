import { Injectable } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';

@Injectable()
export class TenantsService {
  constructor(private readonly db: DatabaseService) {}

  async findById(id: string): Promise<any> {
    return this.db.tenant.findUnique({
      where: { id },
      include: {
        workspaces: true,
      },
    });
  }

  async getTrialStatus(tenantId: string): Promise<{
    isTrialActive: boolean;
    daysRemaining: number;
    trialEndAt: Date | null;
    trialConverted: boolean;
  } | null> {
    const tenant = await this.db.tenant.findUnique({
      where: { id: tenantId },
      select: {
        plan: true,
        trialStartAt: true,
        trialEndAt: true,
        trialConverted: true,
      },
    });

    if (!tenant) return null;

    const now = new Date();
    const isTrialActive = tenant.plan === 'TRIAL' && tenant.trialEndAt && tenant.trialEndAt > now;
    const daysRemaining = tenant.trialEndAt
      ? Math.max(0, Math.ceil((tenant.trialEndAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      : 0;

    return {
      isTrialActive: !!isTrialActive,
      daysRemaining,
      trialEndAt: tenant.trialEndAt,
      trialConverted: tenant.trialConverted,
    };
  }
}
