import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Body,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes, ApiBody, ApiParam, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { UploadsService } from './uploads.service';

@ApiTags('uploads')
@Controller('uploads')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class UploadsController {
  constructor(
    private readonly uploadsService: UploadsService,
  ) {}

  /**
   * Unified upload endpoint - handles any file type
   * Stores file in S3 with structure: {tenantId}/{workspaceId}/{folder}/{filename}
   * Stores S3 key in database, returns attachment ID (use GET /uploads/:id for presigned URL)
   */
  @Post()
  @UseInterceptors(FileInterceptor('file', {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB default
    },
  }))
  @ApiOperation({ 
    summary: 'Upload any file to S3',
    description: 'Uploads file to S3 with tenant/workspace folder structure. Returns attachment ID. Use GET /uploads/:id to get presigned URL.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
        folder: {
          type: 'string',
          example: 'attachments',
          description: 'Folder category: attachments, campaigns, templates, avatars, etc.',
        },
      },
    },
  })
  @ApiQuery({ name: 'workspaceId', required: true, description: 'Workspace ID' })
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body('folder') folder: string,
    @Query('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    if (!workspaceId) {
      throw new BadRequestException('Workspace ID is required');
    }

    const result = await this.uploadsService.uploadAndStore(file, {
      workspaceId,
      tenantId: user.tenantId,
      userId: user.userId,
      folder: folder || 'attachments',
    });

    return {
      id: result.id,
      s3Key: result.s3Key,
      originalName: result.originalName,
      size: result.size,
      mimeType: result.mimeType,
      folder: result.folder,
      message: 'File uploaded. Use GET /uploads/:id to get presigned URL.',
    };
  }

  /**
   * Get attachment with presigned URL
   * Best practice: Generate presigned URLs on-demand for security
   */
  @Get(':id')
  @ApiOperation({ 
    summary: 'Get attachment with presigned URL',
    description: 'Returns attachment metadata with a presigned URL that expires after specified time.',
  })
  @ApiParam({ name: 'id', description: 'Attachment ID' })
  @ApiQuery({ name: 'expiresIn', required: false, description: 'URL expiration in seconds (default: 3600)', type: Number })
  async getAttachment(
    @Param('id') id: string,
    @Query('expiresIn') expiresIn?: string,
  ) {
    const expiresInSeconds = expiresIn ? parseInt(expiresIn, 10) : 3600;
    return this.uploadsService.getAttachmentWithUrl(id, expiresInSeconds);
  }

  /**
   * Delete attachment from S3 and database
   */
  @Delete(':id')
  @ApiOperation({ summary: 'Delete attachment' })
  @ApiParam({ name: 'id', description: 'Attachment ID' })
  @ApiQuery({ name: 'workspaceId', required: true, description: 'Workspace ID for authorization' })
  async deleteAttachment(
    @Param('id') id: string,
    @Query('workspaceId') workspaceId: string,
  ) {
    await this.uploadsService.deleteAttachment(id, workspaceId);
    return { message: 'Attachment deleted successfully' };
  }

  /**
   * Legacy endpoint for backward compatibility
   * @deprecated Use POST /uploads instead
   */
  @Post('file')
  @UseInterceptors(FileInterceptor('file', {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB
    },
  }))
  @ApiOperation({ summary: '[Deprecated] Upload a file to S3 - Use POST /uploads instead' })
  @ApiConsumes('multipart/form-data')
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body('folder') folder: string,
    @Query('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.upload(file, folder, workspaceId, user);
  }

  /**
   * Legacy endpoint for image uploads
   * @deprecated Use POST /uploads with folder=campaigns instead
   */
  @Post('image')
  @UseInterceptors(FileInterceptor('image', {
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB for images
    },
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new BadRequestException('Only image files are allowed'), false);
      }
    },
  }))
  @ApiOperation({ summary: '[Deprecated] Upload an image - Use POST /uploads with folder=campaigns instead' })
  @ApiConsumes('multipart/form-data')
  async uploadImage(
    @UploadedFile() file: Express.Multer.File,
    @Body('folder') folder: string,
    @Query('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('File must be an image');
    }

    const result = await this.uploadsService.uploadAndStore(file, {
      workspaceId,
      tenantId: user.tenantId,
      userId: user.userId,
      folder: folder || 'campaigns',
    });

    // For campaign images, return public URL (never expires)
    // For other files, return presigned URL (temporary access)
    const attachmentWithUrl = await this.uploadsService.getAttachmentWithUrl(result.id);

    return {
      id: result.id,
      url: attachmentWithUrl.url, // Public URL for campaigns (never expires), presigned URL for others
      key: result.s3Key,
      filename: result.originalName,
      size: result.size,
      mimeType: result.mimeType,
      message: 'Use GET /uploads/:id to get a fresh presigned URL when needed',
    };
  }
}

