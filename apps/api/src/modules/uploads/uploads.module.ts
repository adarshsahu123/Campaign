import { Module } from '@nestjs/common';
import { UploadsController } from './uploads.controller';
import { StorageModule } from '@/common/storage/storage.module';
import { DatabaseModule } from '@/common/database/database.module';

@Module({
  imports: [StorageModule, DatabaseModule],
  controllers: [UploadsController],
})
export class UploadsModule {}



