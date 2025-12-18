import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { EncryptionModule } from '@/common/encryption/encryption.module';
import { ProviderCredentialsService } from './provider-credentials.service';

@Module({
  imports: [ConfigModule, DatabaseModule, EncryptionModule],
  providers: [ProviderCredentialsService],
  exports: [ProviderCredentialsService],
})
export class ProviderCredentialsModule {}


