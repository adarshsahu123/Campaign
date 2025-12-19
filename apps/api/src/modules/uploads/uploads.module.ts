import { Module } from '@nestjs/common';
import { UploadsController } from './uploads.controller';
import { UploadsService } from './uploads.service';
import { StorageModule } from '@/common/storage/storage.module';
import { DatabaseModule } from '@/common/database/database.module';
import { LoggerModule } from '@/common/logger/logger.module';

@Module({
  imports: [StorageModule, DatabaseModule, LoggerModule],
  controllers: [UploadsController],
  providers: [UploadsService],
  exports: [UploadsService],
})
export class UploadsModule {}



