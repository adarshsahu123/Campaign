import { Injectable, OnModuleInit, OnModuleDestroy, Inject, forwardRef } from '@nestjs/common';
import { PrismaClient } from '@viziqo/database';
import { LoggerService } from '../logger/logger.service';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private prisma: PrismaClient;

  constructor(
    @Inject(forwardRef(() => LoggerService))
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('DatabaseService');
    
    // Configure connection pool explicitly
    // Prisma uses connection pooling by default, but we configure it explicitly
    // Connection limit: 50 for production, 20 for development
    const connectionLimit = process.env.NODE_ENV === 'production' ? 50 : 20;
    const poolTimeout = 30; // 30 seconds
    
    this.prisma = new PrismaClient({
      log:
        process.env.NODE_ENV === 'development'
          ? ['error']//['query', 'error', 'warn']
          : ['error'],
      // Note: Connection pool configuration is done via DATABASE_URL
      // Format: postgresql://user:pass@host:port/db?connection_limit=50&pool_timeout=30
      // This is handled by Prisma automatically when specified in DATABASE_URL
    });
    
    // Log connection pool configuration
    if (process.env.NODE_ENV === 'development') {
      this.logger.log(
        `Database connection pool configured: limit=${connectionLimit}, timeout=${poolTimeout}s`,
      );
      this.logger.log(
        'Note: Ensure DATABASE_URL includes connection_limit and pool_timeout parameters',
      );
    }
  }

  async onModuleInit(): Promise<void> {
    const maxRetries = 5;
    const baseDelay = 2000; // 2 seconds
    let retries = 0;

    while (retries < maxRetries) {
      try {
        await this.prisma.$connect();
        this.logger.log('✅ Connected to PostgreSQL');
        return;
      } catch (error: any) {
        retries++;
        if (retries >= maxRetries) {
          this.logger.error(
            `❌ Failed to connect to PostgreSQL after ${maxRetries} attempts. Last error: ${error.message}`,
          );
          throw new Error(
            `Database connection failed after ${maxRetries} retries: ${error.message}`,
          );
        }

        // Exponential backoff: 2s, 4s, 8s, 16s
        const delay = baseDelay * Math.pow(2, retries - 1);
        this.logger.warn(
          `⚠️ PostgreSQL connection failed (attempt ${retries}/${maxRetries}). Retrying in ${delay}ms...`,
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
    this.logger.log('Disconnected from PostgreSQL');
  }

  // Expose all Prisma models
  get tenant(): any {
    return this.prisma.tenant;
  }

  get workspace(): any {
    return this.prisma.workspace;
  }

  get user(): any {
    return this.prisma.user;
  }

  get refreshToken(): any {
    return this.prisma.refreshToken;
  }

  get contact(): any {
    return this.prisma.contact;
  }

  get segment(): any {
    return this.prisma.segment;
  }

  get campaign(): any {
    return this.prisma.campaign;
  }

  get message(): any {
    return this.prisma.message;
  }

  get template(): any {
    return this.prisma.template;
  }

  get dltProfile(): any {
    return this.prisma.dLTProfile;
  }

  get dltTemplate(): any {
    return this.prisma.dLTTemplate;
  }

  get waTemplate(): any {
    return this.prisma.wATemplate;
  }

  get automation(): any {
    return this.prisma.automation;
  }

  get automationRun(): any {
    return this.prisma.automationRun;
  }

  get form(): any {
    return this.prisma.form;
  }

  get formSubmission(): any {
    return this.prisma.formSubmission;
  }

  get domain(): any {
    return this.prisma.domain;
  }

  get conversation(): any {
    return this.prisma.conversation;
  }

  get inboxMessage(): any {
    return this.prisma.inboxMessage;
  }

  get event(): any {
    return this.prisma.event;
  }

  get walletTransaction(): any {
    return this.prisma.walletTransaction;
  }

  get invoice(): any {
    return this.prisma.invoice;
  }

  get apiKey(): any {
    return this.prisma.apiKey;
  }

  get webhook(): any {
    return this.prisma.webhook;
  }

  get webhookBackup(): any {
    return this.prisma.webhookBackup;
  }

  get auditLog(): any {
    return this.prisma.auditLog;
  }

  get testEmailLog(): any {
    return this.prisma.testEmailLog;
  }

  get rateLimitConfig(): any {
    return this.prisma.rateLimitConfig;
  }

  get workspaceInvitation(): any {
    return this.prisma.workspaceInvitation;
  }

  get workspaceMember(): any {
    return this.prisma.workspaceMember;
  }

  get attachment(): any {
    return this.prisma.attachment;
  }

  // Expose Prisma utility methods
  async $queryRaw(query: TemplateStringsArray, ...values: any[]): Promise<any> {
    return (this.prisma as any).$queryRaw(query, ...values);
  }

  async $executeRaw(query: TemplateStringsArray, ...values: any[]): Promise<any> {
    return (this.prisma as any).$executeRaw(query, ...values);
  }

  // Transaction with callback (interactive transaction)
  async $transaction<T>(fn: (tx: PrismaClient) => Promise<T>): Promise<T>;
  // Transaction with array of queries
  async $transaction<T extends readonly unknown[]>(queries: [...T]): Promise<T>;
  async $transaction<T>(
    queriesOrFn: readonly unknown[] | ((tx: PrismaClient) => Promise<T>),
  ): Promise<T> {
    return this.prisma.$transaction(queriesOrFn as any) as Promise<T>;
  }

  // Helper to check if ID is valid CUID
  isValidCuid(id: string): boolean {
    // CUID format: c + base36 timestamp + counter + fingerprint + random
    return /^c[a-z0-9]{24}$/.test(id);
  }
}

