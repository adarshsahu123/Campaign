# ✅ Template Loading - Backend Solution

## 🎯 Problem Solved:

**OLD APPROACH (Unreliable):**
- ❌ Used `window` variable for data transfer
- ❌ Data lost on page refresh
- ❌ Race conditions during navigation
- ❌ Throws errors if data is gone

**NEW APPROACH (Reliable):**
- ✅ Pass template name in URL
- ✅ Fetch template from backend
- ✅ Works on page refresh
- ✅ No memory/storage issues
- ✅ Clean and professional

---

## 🔧 How It Works:

### 1. **Template Gallery** (`apps/web/src/app/(dashboard)/templates/page.tsx`)
When user clicks "Use Template":
```typescript
const handleUseTemplate = (template: SystemTemplate) => {
  // Pass template name in URL
  const encodedName = encodeURIComponent(template.name);
  router.push(`/campaigns/new?channel=EMAIL&templateName=${encodedName}`);
};
```

### 2. **Backend API** (`apps/api/src/modules/templates/`)

**New Endpoint:**
```
GET /api/v1/templates/system/by-name/:name
```

**Controller:**
```typescript
@Get('system/by-name/:name')
async getSystemTemplateByName(@Param('name') name: string) {
  return this.templatesService.getSystemTemplateByName(name);
}
```

**Service:**
```typescript
async getSystemTemplateByName(name: string): Promise<SystemTemplate | null> {
  const template = this.systemTemplates.find(t => t.name === name);
  if (!template) {
    throw new NotFoundException(`System template '${name}' not found`);
  }
  return template;
}
```

### 3. **Campaign Page** (`apps/web/src/app/(dashboard)/campaigns/new/page.tsx`)

**Get template name from URL:**
```typescript
const templateName = searchParams.get('templateName') || '';
```

**Fetch template from backend:**
```typescript
const { data: templateData } = useQuery({
  queryKey: ['system-template', templateName],
  queryFn: async () => {
    if (!templateName) return null;
    const encodedName = encodeURIComponent(templateName);
    return api.get(`/templates/system/by-name/${encodedName}`);
  },
  enabled: !!templateName && !isEditMode,
});
```

**Load template when fetched:**
```typescript
useEffect(() => {
  if (templateData && !isEditMode) {
    setFormData((prev) => ({
      ...prev,
      subject: templateData.subject,
      emailBlocks: templateData.blocks,
      channel: 'EMAIL',
    }));
    setCurrentStep(2);
    toast({ title: 'Template loaded!' });
  }
}, [templateData, isEditMode, toast]);
```

---

## ✅ Benefits:

1. **Page Refresh Safe**
   - URL contains template name
   - Backend fetches fresh data
   - No data loss!

2. **Shareable URLs**
   ```
   http://localhost:3000/campaigns/new?channel=EMAIL&templateName=Welcome%20Email
   ```
   - Can bookmark
   - Can share with team
   - Professional!

3. **No Race Conditions**
   - React Query handles loading
   - Automatic retries
   - Loading states

4. **Backend as Source of Truth**
   - Templates stored in one place
   - Easy to update
   - Consistent data

---

## 🧪 Test It:

1. **Go to templates:**
   http://localhost:3000/templates

2. **Click "Use Template"**
   - Should navigate to: `/campaigns/new?channel=EMAIL&templateName=Welcome%20Email`

3. **Page loads template:**
   - ✅ Subject pre-filled
   - ✅ Blocks loaded
   - ✅ Toast notification

4. **Try refreshing (F5):**
   - ✅ Template still loads!
   - ✅ No errors!
   - ✅ All data intact!

---

## 📋 URL Examples:

```
# Welcome Email
/campaigns/new?channel=EMAIL&templateName=Welcome%20Email

# Password Reset
/campaigns/new?channel=EMAIL&templateName=Password%20Reset

# Product Launch
/campaigns/new?channel=EMAIL&templateName=Product%20Launch
```

---

## 🎯 What Changed:

### Files Modified:
1. ✅ `apps/api/src/modules/templates/templates.controller.ts`
   - Added `GET /templates/system/by-name/:name` endpoint

2. ✅ `apps/api/src/modules/templates/templates.service.ts`
   - Added `getSystemTemplateByName()` method

3. ✅ `apps/web/src/app/(dashboard)/templates/page.tsx`
   - Changed `handleUseTemplate()` to use URL params

4. ✅ `apps/web/src/app/(dashboard)/campaigns/new/page.tsx`
   - Removed window variable logic
   - Added React Query to fetch template
   - Simplified useEffect

---

## 🚀 This Is Production-Ready!

- ✅ Reliable
- ✅ Scalable
- ✅ Maintainable
- ✅ Professional
- ✅ Works on refresh
- ✅ No memory leaks
- ✅ Clean URLs

🎉 **Much better than window variables!**


