# S3 Storage Best Practices - VIZIQO

## Overview

This document outlines the best practices for file storage in VIZIQO using Amazon S3 with presigned URLs and proper folder structure.

## Architecture

### Folder Structure

Files are organized in S3 with the following structure:
```
s3://{bucket}/
└── {tenantId}/
    └── {workspaceId}/
        └── {folder}/
            └── {timestamp}-{random}.{ext}
```

**Example:**
```
s3://viziqo-uploads/
└── cmj6avxq00000u4pcjpdcb16j/          (tenantId)
    └── cmj6avxqo0002u4pcpw28j2bu/      (workspaceId)
        ├── attachments/
        │   └── 1703123456789-a1b2c3d4.pdf
        ├── campaigns/
        │   └── 1703123456789-e5f6g7h8.jpg
        ├── templates/
        │   └── 1703123456789-i9j0k1l2.png
        └── avatars/
            └── 1703123456789-m3n4o5p6.jpg
```

### Database Schema

The `Attachment` model stores:
- **`s3Key`**: The S3 object key (primary storage) - **REQUIRED**
- **`url`**: Always `null` - We never store public URLs. Always use presigned URLs.
- **`tenantId`**: For tenant-level organization
- **`workspaceId`**: For workspace isolation
- **`folder`**: Category (attachments, campaigns, templates, avatars)

**Important:** 
- We store **only** the S3 key, never public URLs
- The `url` field is always `null` in the database
- All file access uses presigned URLs generated on-demand
- Presigned URLs expire for security (default: 1 hour)

## API Endpoints

### 1. Upload File (Unified Endpoint)

```http
POST /uploads?workspaceId={workspaceId}
Content-Type: multipart/form-data

Body:
- file: File (max 10MB)
- folder: string (optional, default: "attachments")
```

**Response:**
```json
{
  "id": "cmj7...",
  "s3Key": "tenantId/workspaceId/folder/filename.ext",
  "originalName": "document.pdf",
  "size": 1024000,
  "mimeType": "application/pdf",
  "folder": "attachments",
  "message": "File uploaded. Use GET /uploads/:id to get presigned URL."
}
```

**Note:** The response does NOT include a URL. Use the GET endpoint to retrieve a presigned URL.

### 2. Get Attachment with Presigned URL

```http
GET /uploads/:id?expiresIn=3600
```

**Response:**
```json
{
  "id": "cmj7...",
  "originalName": "document.pdf",
  "size": 1024000,
  "mimeType": "application/pdf",
  "url": "https://viziqo-uploads.s3.ap-south-1.amazonaws.com/...?X-Amz-Algorithm=...",
  "s3Key": "tenantId/workspaceId/folder/filename.ext"
}
```

**Benefits of Presigned URLs:**
- ✅ Secure: URLs expire after specified time (default: 1 hour)
- ✅ No public access: Files are private by default
- ✅ Workspace isolation: Users can only access files from their workspace
- ✅ Cost-effective: No need for CloudFront for private files

### 3. Delete Attachment

```http
DELETE /uploads/:id?workspaceId={workspaceId}
```

Deletes both the S3 object and database record.

## Best Practices

### 1. **Store S3 Key Only, Never Public URLs**

❌ **Bad:**
```typescript
// Don't store public URLs
attachment.url = "https://bucket.s3.region.amazonaws.com/key";
// Don't generate public URLs
const url = `https://bucket.s3.region.amazonaws.com/${key}`;
```

✅ **Good:**
```typescript
// Store only S3 key, URL is always null
attachment.s3Key = "tenantId/workspaceId/folder/filename.ext";
attachment.url = null; // Always null - use presigned URLs
```

### 2. **Generate Presigned URLs On-Demand**

❌ **Bad:**
```typescript
// Don't generate URLs at upload time
const url = await s3Storage.getPresignedUrl(key);
// Store URL in database - URLs expire!
```

✅ **Good:**
```typescript
// Generate presigned URL when needed
const attachment = await getAttachment(id);
const url = await s3Storage.getPresignedUrl(attachment.s3Key, 3600);
```

### 3. **Use Proper Folder Structure**

✅ **Recommended Folders:**
- `attachments` - Email attachments, message files
- `campaigns` - Campaign images, media
- `templates` - Template preview images
- `avatars/users` - User profile pictures
- `avatars/workspaces` - Workspace logos

### 4. **Workspace Isolation**

✅ **Always validate workspace access:**
```typescript
const attachment = await db.attachment.findFirst({
  where: {
    id: attachmentId,
    workspaceId: userWorkspaceId, // Ensure access
  },
});
```

### 5. **Set Appropriate Expiration Times**

- **Short-lived (1 hour)**: User downloads, previews
- **Medium (24 hours)**: Email attachments, shared links
- **Long (7 days)**: Public assets, CDN-cached content

### 6. **File Size Limits**

- **Attachments**: 10MB max
- **Images**: 5MB max
- **Videos**: Consider separate endpoint with higher limit

## Usage Examples

### Frontend: Upload File

```typescript
const formData = new FormData();
formData.append('file', file);
formData.append('folder', 'campaigns');

const response = await api.post(`/uploads?workspaceId=${workspaceId}`, formData);
// response.id is the attachment ID
```

### Frontend: Get File URL

```typescript
// Get presigned URL (expires in 1 hour)
const attachment = await api.get(`/uploads/${attachmentId}?expiresIn=3600`);
// Use attachment.url to display/download file
```

### Backend: Retrieve Attachment

```typescript
// In a service
const attachment = await uploadsService.getAttachmentWithUrl(attachmentId, 3600);
// attachment.url is a presigned URL valid for 1 hour
```

## Migration from Old System

If you have existing attachments with full URLs stored:

1. **Extract S3 key from URL:**
```typescript
const url = "https://bucket.s3.region.amazonaws.com/tenant/workspace/folder/file.ext";
const s3Key = url.split('.amazonaws.com/')[1]; // Extract key
```

2. **Update database:**
```sql
UPDATE "Attachment" 
SET "s3Key" = SUBSTRING("url" FROM 'amazonaws\.com/(.+)$'),
    "url" = NULL
WHERE "s3Key" IS NULL AND "url" IS NOT NULL;
```

3. **Always use presigned URLs:**
```typescript
// ❌ Never use stored URLs (they're always null now)
const url = attachment.url; // This is always null

// ✅ Always generate presigned URLs
const attachment = await uploadsService.getAttachmentWithUrl(attachment.id);
const url = attachment.url; // Presigned URL (expires in 1 hour)
```

## Security Considerations

1. **Private Bucket**: S3 bucket should be private (not public)
2. **Workspace Validation**: Always validate workspace access before generating URLs
3. **Expiration**: Use appropriate expiration times (shorter = more secure)
4. **CORS**: Configure CORS for frontend access if needed
5. **IAM Policies**: Use least-privilege IAM policies for S3 access

## Cost Optimization

1. **Lifecycle Policies**: Set up S3 lifecycle policies to move old files to cheaper storage
2. **Compression**: Compress images before upload
3. **CDN**: Use CloudFront for frequently accessed public assets
4. **Cleanup**: Regularly delete orphaned attachments

## Folder Categories

| Folder | Use Case | Max Size | Example |
|--------|----------|----------|---------|
| `attachments` | Email attachments, message files | 10MB | PDFs, documents |
| `campaigns` | Campaign images, media | 5MB | JPG, PNG for emails |
| `templates` | Template preview images | 5MB | Template thumbnails |
| `avatars/users` | User profile pictures | 2MB | User avatars |
| `avatars/workspaces` | Workspace logos | 2MB | Workspace branding |

## Error Handling

```typescript
try {
  const attachment = await uploadsService.getAttachmentWithUrl(id);
} catch (error) {
  if (error instanceof NotFoundException) {
    // Attachment not found
  } else {
    // S3 error or other issue
  }
}
```

## Testing

```typescript
// Upload test
const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });
const formData = new FormData();
formData.append('file', file);

const upload = await api.post('/uploads?workspaceId=xxx', formData);
expect(upload.id).toBeDefined();
expect(upload.s3Key).toContain('tenantId/workspaceId');

// Retrieve test
const attachment = await api.get(`/uploads/${upload.id}`);
expect(attachment.url).toContain('X-Amz-Signature'); // Presigned URL signature
```





