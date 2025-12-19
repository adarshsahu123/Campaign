/**
 * Logger Module
 * 
 * Provides LoggerService throughout the application
 * Can be imported globally for use in any module
 */

import { Global, Module } from '@nestjs/common';
import { LoggerService } from './logger.service';

@Global()
@Module({
  providers: [LoggerService],
  exports: [LoggerService],
})
export class LoggerModule {}
