# S3 Storage Refactoring Summary

## What Changed

### 1. **Unified Upload Endpoint**
- **Before:** Separate endpoints for files (`/uploads/file`) and images (`/uploads/image`)
- **After:** Single unified endpoint `POST /uploads` that handles all file types
- **Benefits:** Consistent API, easier to maintain, better organization

### 2. **Presigned URLs**
- **Before:** Full S3 URLs stored in database (public or long-lived)
- **After:** S3 keys stored in database, presigned URLs generated on-demand
- **Benefits:** 
  - ✅ More secure (URLs expire)
  - ✅ Private by default
  - ✅ Better access control

### 3. **Proper Folder Structure**
- **Before:** `{folder}/{workspaceId}/{filename}`
- **After:** `{tenantId}/{workspaceId}/{folder}/{filename}`
- **Benefits:**
  - ✅ Tenant-level isolation
  - ✅ Better organization
  - ✅ Easier to manage and audit

### 4. **Database Schema Updates**
- Added `s3Key` field (primary storage for S3 object key)
- Added `tenantId` field (for tenant organization)
- Added `folder` field (for categorization)
- `url` field kept for backward compatibility (deprecated)

## Migration Required

### Database Migration

Run Prisma migration to add new fields:

```bash
cd packages/database
pnpm prisma migrate dev --name add_s3_key_and_tenant_fields
```

### Code Updates

1. **Update frontend to use new endpoint:**
```typescript
// Old
await api.post('/uploads/file?workspaceId=xxx', formData);

// New
await api.post('/uploads?workspaceId=xxx', formData);
```

2. **Update to use presigned URLs:**
```typescript
// Old
const url = attachment.url; // Direct URL

// New
const attachment = await api.get(`/uploads/${attachmentId}`);
const url = attachment.url; // Presigned URL
```

3. **Update email builder:**
```typescript
// Old
await api.post('/uploads/image?workspaceId=xxx', formData);

// New
const formData = new FormData();
formData.append('file', file);
formData.append('folder', 'campaigns');
await api.post('/uploads?workspaceId=xxx', formData);
```

## New Service Methods

### UploadsService

- `uploadAndStore()` - Upload file and store metadata
- `getAttachmentWithUrl()` - Get attachment with presigned URL
- `getAttachmentsWithUrls()` - Get multiple attachments with URLs
- `deleteAttachment()` - Delete from S3 and database
- `getAttachment()` - Get metadata only

## API Changes

### New Endpoints

1. `POST /uploads` - Unified upload endpoint
2. `GET /uploads/:id` - Get attachment with presigned URL
3. `DELETE /uploads/:id` - Delete attachment

### Deprecated Endpoints (Still Work)

1. `POST /uploads/file` - Use `POST /uploads` instead
2. `POST /uploads/image` - Use `POST /uploads` with `folder=campaigns` instead

## Folder Structure

```
s3://viziqo-uploads/
└── {tenantId}/
    └── {workspaceId}/
        ├── attachments/     (Email attachments)
        ├── campaigns/       (Campaign images)
        ├── templates/       (Template previews)
        └── avatars/         (User/workspace avatars)
```

## Benefits

1. **Security:** Presigned URLs expire, files are private
2. **Organization:** Tenant/workspace/folder structure
3. **Scalability:** Easy to add new folder types
4. **Maintainability:** Single unified endpoint
5. **Cost:** No unnecessary public URLs

## Testing Checklist

- [ ] Upload file via `POST /uploads`
- [ ] Retrieve file via `GET /uploads/:id` (check presigned URL)
- [ ] Delete file via `DELETE /uploads/:id`
- [ ] Verify workspace isolation (can't access other workspace files)
- [ ] Verify URL expiration (presigned URL expires after set time)
- [ ] Test with different folders (attachments, campaigns, templates)
- [ ] Test file size limits
- [ ] Test file type validation

## Rollback Plan

If issues arise:

1. Old endpoints (`/uploads/file`, `/uploads/image`) still work
2. `url` field in database still exists for backward compatibility
3. Can revert to using direct URLs if needed

## Next Steps

1. Run database migration
2. Update frontend components to use new endpoints
3. Test thoroughly
4. Monitor for any issues
5. Remove deprecated endpoints after migration period





