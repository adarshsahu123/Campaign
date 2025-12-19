import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { S3StorageService } from '@/common/storage/s3-storage.service';
import { LoggerService } from '@/common/logger/logger.service';

@Injectable()
export class UploadsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly s3Storage: S3StorageService,
    private readonly logger: LoggerService,
  ) {
    this.logger.setContext('UploadsService');
  }

  /**
   * Upload a file and store metadata in database
   * For campaign images: Returns public URL (never expires)
   * For other files: Returns S3 key (use getAttachmentUrl for presigned URL)
   */
  async uploadAndStore(
    file: Express.Multer.File,
    options: {
      workspaceId: string;
      tenantId?: string;
      userId: string;
      folder?: string;
      inboxMessageId?: string;
    },
  ) {
    const { workspaceId, tenantId, userId, folder = 'attachments', inboxMessageId } = options;

    // Campaign images should be public (for email campaigns - no expiration)
    const isCampaignImage = folder === 'campaigns';
    
    // Upload to S3
    const result = await this.s3Storage.uploadFile({
      file,
      folder,
      workspaceId,
      tenantId,
      userId,
      makePublic: isCampaignImage, // Make campaign images public
    });

    // Generate URL based on file type
    const url = isCampaignImage 
      ? this.s3Storage.getPublicUrl(result.key) // Public URL for campaigns (never expires)
      : null; // Private files - use presigned URLs

    // Store metadata in database
    const attachment = await this.db.attachment.create({
      data: {
        filename: result.key, // Store S3 key as filename
        originalName: result.filename,
        mimeType: result.mimeType,
        size: result.size,
        s3Key: result.key, // Primary storage for S3 key
        url: url, // Public URL for campaigns, null for private files
        workspaceId,
        tenantId,
        uploadedBy: userId,
        folder,
        ...(inboxMessageId && { inboxMessageId }),
      },
    });

    this.logger.log(`File stored: attachmentId=${attachment.id}, s3Key=${result.key}, public=${isCampaignImage}`);

    return {
      id: attachment.id,
      s3Key: result.key,
      originalName: result.filename,
      size: result.size,
      mimeType: result.mimeType,
      folder,
      url: url, // Return public URL for campaigns
    };
  }

  /**
   * Get attachment with URL
   * For campaign images: Returns public URL (never expires)
   * For other files: Returns presigned URL (temporary access)
   */
  async getAttachmentWithUrl(
    attachmentId: string, expiresIn: number = 3600): Promise<{
      id: string;
      originalName: string;
      size: number;
      mimeType: string;
      url: string; // Public URL for campaigns, presigned URL for others
      s3Key: string;
    }> {
    const attachment = await this.db.attachment.findUnique({
      where: { id: attachmentId },
    });

    if (!attachment) {
      throw new NotFoundException(`Attachment ${attachmentId} not found`);
    }

    // Handle backward compatibility: if s3Key doesn't exist, try to extract from url
    let s3Key = attachment.s3Key;
    if (!s3Key && attachment.url) {
      // Extract S3 key from URL (backward compatibility)
      const urlMatch = attachment.url.match(/amazonaws\.com\/(.+)$/);
      if (urlMatch) {
        s3Key = urlMatch[1];
        // Update database with s3Key for future use
        await this.db.attachment.update({
          where: { id: attachmentId },
          data: { s3Key },
        });
      } else {
        throw new Error('Cannot determine S3 key for attachment');
      }
    }

    if (!s3Key) {
      throw new Error('Attachment does not have a valid S3 key');
    }

    // Campaign images use public URLs (stored in database, never expire)
    // Other files use presigned URLs (temporary access)
    const isCampaignImage = attachment.folder === 'campaigns';
    const url = isCampaignImage && attachment.url
      ? attachment.url // Use stored public URL
      : await this.s3Storage.getPresignedUrl(s3Key, expiresIn); // Generate presigned URL

    return {
      id: attachment.id,
      originalName: attachment.originalName,
      size: attachment.size,
      mimeType: attachment.mimeType,
      url: url,
      s3Key: s3Key,
    };
  }

  /**
   * Get multiple attachments with presigned URLs
   */
  async getAttachmentsWithUrls(
    attachmentIds: string[],
    expiresIn: number = 3600,
  ): Promise<Array<{
      id: string;
      originalName: string;
      size: number;
      mimeType: string;
      url: string;
      s3Key: string;
    }>> {
    const attachments = await this.db.attachment.findMany({
      where: { id: { in: attachmentIds } },
    });

    // Generate presigned URLs for all attachments
    const attachmentsWithUrls = await Promise.all(
      attachments.map(async (attachment: any) => {
        // Handle backward compatibility: if s3Key doesn't exist, try to extract from url
        let s3Key = attachment.s3Key;
        if (!s3Key && attachment.url) {
          const urlMatch = attachment.url.match(/amazonaws\.com\/(.+)$/);
          if (urlMatch) {
            s3Key = urlMatch[1];
            // Update database with s3Key for future use
            await this.db.attachment.update({
              where: { id: attachment.id },
              data: { s3Key },
            });
          }
        }

        if (!s3Key) {
          throw new Error(`Attachment ${attachment.id} does not have a valid S3 key`);
        }

        const presignedUrl = await this.s3Storage.getPresignedUrl(s3Key, expiresIn);
        return {
          id: attachment.id,
          originalName: attachment.originalName,
          size: attachment.size,
          mimeType: attachment.mimeType,
          url: presignedUrl,
          s3Key: s3Key,
        };
      }),
    );

    return attachmentsWithUrls;
  }

  /**
   * Delete attachment from both S3 and database
   */
  async deleteAttachment(attachmentId: string, workspaceId: string): Promise<void> {
    const attachment = await this.db.attachment.findFirst({
      where: {
        id: attachmentId,
        workspaceId, // Ensure workspace access
      },
    });

    if (!attachment) {
      throw new NotFoundException(`Attachment ${attachmentId} not found`);
    }

    // Handle backward compatibility: get s3Key from url if needed
    let s3Key = attachment.s3Key;
    if (!s3Key && attachment.url) {
      const urlMatch = attachment.url.match(/amazonaws\.com\/(.+)$/);
      if (urlMatch) {
        s3Key = urlMatch[1];
      }
    }

    if (s3Key) {
      // Delete from S3
      await this.s3Storage.deleteFile(s3Key);
    }

    // Delete from database
    await this.db.attachment.delete({
      where: { id: attachmentId },
    });

    this.logger.log(`Attachment deleted: ${attachmentId}, s3Key=${s3Key || 'N/A'}`);
  }

  /**
   * Get attachment metadata (without URL - for listing)
   */
  async getAttachment(attachmentId: string) {
    const attachment = await this.db.attachment.findUnique({
      where: { id: attachmentId },
    });

    if (!attachment) {
      throw new NotFoundException(`Attachment ${attachmentId} not found`);
    }

    return attachment;
  }
}


