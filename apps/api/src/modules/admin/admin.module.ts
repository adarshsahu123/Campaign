import { Module, Global } from '@nestjs/common';
import { RateLimitsController } from './rate-limits.controller';
import { RateLimitConfigService } from '@/common/services/rate-limit-config.service';

@Global() // Make available everywhere
@Module({
  controllers: [RateLimitsController],
  providers: [RateLimitConfigService],
  exports: [RateLimitConfigService],
})
export class AdminModule {}

