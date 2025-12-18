import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

/**
 * Symmetric encryption for sensitive provider credentials stored in DB.
 * Format: base64(iv).base64(tag).base64(ciphertext)
 */
@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;

  constructor(private readonly configService: ConfigService) {
    const encryptionKeyHex = this.configService.get<string>('ENCRYPTION_KEY');
    if (!encryptionKeyHex) {
      // We intentionally don't throw here to keep dev experience smooth.
      // Endpoints that need encryption will throw a clear error if used without ENCRYPTION_KEY.
      this.key = Buffer.alloc(32, 0);
      return;
    }

    const keyBuf = Buffer.from(encryptionKeyHex, 'hex');
    if (keyBuf.length !== 32) {
      throw new Error('ENCRYPTION_KEY must be 32 bytes hex (64 hex chars)');
    }
    this.key = keyBuf;
  }

  private ensureKey() {
    if (!this.key || this.key.length !== 32 || this.key.equals(Buffer.alloc(32, 0))) {
      throw new Error('ENCRYPTION_KEY is required to encrypt/decrypt provider credentials');
    }
  }

  encrypt(plainText: string): string {
    this.ensureKey();
    const iv = crypto.randomBytes(12); // recommended IV length for GCM
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64')}.${tag.toString('base64')}.${ciphertext.toString('base64')}`;
  }

  decrypt(encrypted: string): string {
    this.ensureKey();
    const parts = encrypted.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted payload format');
    }
    const [ivB64, tagB64, ctB64] = parts;
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ciphertext = Buffer.from(ctB64, 'base64');

    const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plain.toString('utf8');
  }
}


