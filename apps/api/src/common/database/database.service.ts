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
    this.prisma = new PrismaClient({
      log:
        process.env.NODE_ENV === 'development'
          ? ['error']//['query', 'error', 'warn']
          : ['error'],
    });
  }

  async onModuleInit(): Promise<void> {
    await this.prisma.$connect();
    this.logger.log('✅ Connected to PostgreSQL');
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

