import {
  Controller,
  Post,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '@/common/decorators/current-user.decorator';
import { S3StorageService } from '@/common/storage/s3-storage.service';
import { DatabaseService } from '@/common/database/database.service';
import { Query } from '@nestjs/common';

@ApiTags('uploads')
@Controller('uploads')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class UploadsController {
  constructor(
    private readonly s3Storage: S3StorageService,
    private readonly db: DatabaseService,
  ) {}

  @Post('file')
  @UseInterceptors(FileInterceptor('file', {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB
    },
  }))
  @ApiOperation({ summary: 'Upload a file to S3' })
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
        },
      },
    },
  })
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body('folder') folder: string,
    @Query('workspaceId') workspaceId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    if (!file) {
      throw new Error('No file provided');
    }

    if (!workspaceId) {
      throw new Error('Workspace ID is required');
    }

    const result = await this.s3Storage.uploadFile({
      file,
      folder: folder || 'attachments',
      workspaceId,
      userId: user.userId,
    });

    // Store attachment metadata in database
    const attachment = await this.db.attachment.create({
      data: {
        filename: result.key,
        originalName: result.filename,
        mimeType: result.mimeType,
        size: result.size,
        url: result.url,
        workspaceId,
        uploadedBy: user.userId,
      },
    });

    return {
      id: attachment.id,
      url: result.url,
      filename: result.filename,
      size: result.size,
      mimeType: result.mimeType,
      key: result.key,
    };
  }
}

