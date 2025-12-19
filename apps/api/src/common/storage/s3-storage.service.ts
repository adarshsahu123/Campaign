import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomBytes } from 'crypto';

export interface UploadFileOptions {
  file: Express.Multer.File;
  folder?: string;
  workspaceId?: string;
  tenantId?: string;
  userId?: string;
  makePublic?: boolean; // For campaign images - make them publicly accessible
}

export interface UploadResult {
  key: string;
  filename: string;
  size: number;
  mimeType: string;
}

@Injectable()
export class S3StorageService {
  private readonly logger = new Logger(S3StorageService.name);
  private readonly s3Client: S3Client;
  private readonly bucketName: string;
  private readonly region: string;

  constructor(private readonly configService: ConfigService) {
    this.region = this.configService.get<string>('AWS_REGION') || 'ap-south-1';
    this.bucketName = this.configService.get<string>('AWS_S3_BUCKET') || 'viziqo-uploads';

    this.s3Client = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId: this.configService.get<string>('AWS_ACCESS_KEY_ID') || '',
        secretAccessKey: this.configService.get<string>('AWS_SECRET_ACCESS_KEY') || '',
      },
    });

    this.logger.log(`S3 Storage initialized: bucket=${this.bucketName}, region=${this.region}`);
  }

  /**
   * Upload a file to S3 with proper folder structure: {tenantId}/{workspaceId}/{folder}/{filename}
   * For campaign images, files are made public (no expiration)
   * For other files, use presigned URLs (private by default)
   */
  async uploadFile(options: UploadFileOptions): Promise<UploadResult> {
    const { file, folder = 'uploads', workspaceId, tenantId, userId, makePublic = false } = options;

    // Generate unique filename
    const timestamp = Date.now();
    const randomStr = randomBytes(8).toString('hex');
    const extension = file.originalname.split('.').pop() || 'bin';
    const filename = `${timestamp}-${randomStr}.${extension}`;
    
    // Build S3 key with proper structure: tenant/workspace/folder/filename
    // This ensures proper isolation and organization
    let key: string;
    if (tenantId && workspaceId) {
      key = `${tenantId}/${workspaceId}/${folder}/${filename}`;
    } else if (workspaceId) {
      key = `${workspaceId}/${folder}/${filename}`;
    } else if (tenantId) {
      key = `${tenantId}/${folder}/${filename}`;
    } else {
      key = `${folder}/${filename}`;
    }

    try {
      // Upload to S3
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        // IMPORTANT: Do not use ACLs. Many buckets have Object Ownership set to "Bucket owner enforced",
        // which disables ACLs and causes: "The bucket does not allow ACLs".
        // Public access (for campaign images) should be handled via bucket policy / CloudFront,
        // or by switching to presigned URLs.
        Metadata: {
          originalName: file.originalname,
          uploadedBy: userId || 'system',
          workspaceId: workspaceId || '',
          tenantId: tenantId || '',
          folder: folder || 'uploads',
        },
      });

      await this.s3Client.send(command);

      this.logger.log(`File uploaded: ${key} (${file.size} bytes)${makePublic ? ' [PUBLIC]' : ' [PRIVATE]'}`);

      return {
        key,
        filename: file.originalname,
        size: file.size,
        mimeType: file.mimetype,
        // Note: No URL returned - use getPublicUrl() or getPresignedUrl()
      };
    } catch (error: any) {
      this.logger.error(`Failed to upload file to S3: ${error.message}`, error.stack);
      throw new Error(`File upload failed: ${error.message}`);
    }
  }

  /**
   * Get a public URL for files that are publicly accessible (e.g., campaign images)
   * This URL never expires - perfect for email campaigns
   */
  getPublicUrl(key: string): string {
    // Construct public S3 URL
    // Format: https://{bucket}.s3.{region}.amazonaws.com/{key}
    return `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${key}`;
  }

  /**
   * Get a presigned URL for temporary access (e.g., for downloads)
   * Use this for private files that need temporary access
   */
  async getPresignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const url = await getSignedUrl(this.s3Client, command, { expiresIn });
      return url;
    } catch (error: any) {
      this.logger.error(`Failed to generate presigned URL: ${error.message}`, error.stack);
      throw new Error(`Failed to generate download URL: ${error.message}`);
    }
  }

  /**
   * Delete a file from S3
   */
  async deleteFile(key: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      await this.s3Client.send(command);
      this.logger.log(`File deleted: ${key}`);
    } catch (error: any) {
      this.logger.error(`Failed to delete file from S3: ${error.message}`, error.stack);
      throw new Error(`File deletion failed: ${error.message}`);
    }
  }

}



