# S3 Storage Usage in VIZIQO

## Overview

Amazon S3 is used for storing user-uploaded files and media assets in VIZIQO. This provides scalable, reliable cloud storage for all file uploads.

**⚠️ Important:** See [S3-STORAGE-BEST-PRACTICES.md](./S3-STORAGE-BEST-PRACTICES.md) for the recommended approach using presigned URLs and proper folder structure.

## Current S3 Usage

### 1. **Email Attachments** ✅
- **Endpoint:** `POST /uploads/file`
- **Folder:** `attachments/`
- **Use Case:** Files attached to email messages in the inbox
- **Location:** `apps/api/src/modules/uploads/uploads.controller.ts`
- **Frontend:** `apps/web/src/components/inbox/email-composer.tsx`
- **Storage:** Files are stored in S3 and metadata is saved in the `Attachment` table

### 2. **Campaign Images** ✅ (NEW)
- **Endpoint:** `POST /uploads/image`
- **Folder:** `campaigns/`
- **Use Case:** Images uploaded for email campaigns via the email builder
- **Location:** `apps/api/src/modules/uploads/uploads.controller.ts`
- **Frontend:** `apps/web/src/components/email-builder/email-builder-v3.tsx`
- **Features:**
  - Image upload with validation (image types only, 5MB max)
  - Supports both URL input and file upload
  - Images stored in S3 with workspace isolation

### 3. **Template Preview Images** (Future)
- **Folder:** `templates/`
- **Use Case:** Preview thumbnails for email templates
- **Status:** Can use `/uploads/image?folder=templates`

### 4. **User Avatars** (Future)
- **Folder:** `avatars/users/`
- **Use Case:** User profile pictures
- **Status:** Can use `/uploads/image?folder=avatars/users`

### 5. **Workspace Logos** (Future)
- **Folder:** `avatars/workspaces/`
- **Use Case:** Workspace branding/logos
- **Status:** Can use `/uploads/image?folder=avatars/workspaces`

## S3 Service Implementation

**Location:** `apps/api/src/common/storage/s3-storage.service.ts`

### Key Features:
- ✅ File upload with unique filename generation
- ✅ Workspace-based folder organization
- ✅ Presigned URL generation for secure downloads
- ✅ File deletion support
- ✅ Metadata tracking (original name, uploader, workspace)

### Configuration:
```env
AWS_REGION=ap-south-1
AWS_S3_BUCKET=viziqo-uploads
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
```

## File Organization Structure

```
s3://viziqo-uploads/
├── attachments/
│   └── {workspaceId}/
│       └── {timestamp}-{random}.{ext}
├── campaigns/
│   └── {workspaceId}/
│       └── {timestamp}-{random}.{ext}
├── templates/
│   └── {workspaceId}/
│       └── {timestamp}-{random}.{ext}
└── avatars/
    ├── users/
    │   └── {workspaceId}/
    │       └── {timestamp}-{random}.{ext}
    └── workspaces/
        └── {workspaceId}/
            └── {timestamp}-{random}.{ext}
```

## API Endpoints

### Upload File (General)
```http
POST /uploads/file?workspaceId={id}
Content-Type: multipart/form-data

Body:
- file: File
- folder: string (optional, default: "attachments")
```

### Upload Image (Campaigns/Templates)
```http
POST /uploads/image?workspaceId={id}
Content-Type: multipart/form-data

Body:
- image: File (image/* only, max 5MB)
- folder: string (optional, default: "campaigns")
```

## Benefits of Using S3

1. **Scalability:** Handle unlimited file uploads without server storage concerns
2. **Reliability:** 99.999999999% (11 9's) durability
3. **Performance:** CDN integration for fast global access
4. **Cost-Effective:** Pay only for what you use
5. **Security:** Workspace isolation, presigned URLs for secure access
6. **Backup:** Automatic redundancy and versioning support

## Migration Notes

- All file uploads should go through S3, not local storage
- Existing URLs in database can remain (backward compatible)
- New uploads automatically use S3
- Email builder now supports both URL input and S3 upload

## Future Enhancements

- [ ] Image optimization/compression before upload
- [ ] CDN integration for faster image delivery
- [ ] File versioning for templates
- [ ] Automatic cleanup of orphaned files
- [ ] Image cropping/resizing on upload
- [ ] Bulk file upload support





