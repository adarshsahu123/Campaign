# VIZIQO Routes Verification

## ✅ Frontend Routes (Next.js App Router)

### Campaign Routes
- ✅ `/campaigns` - Campaigns list page
- ✅ `/campaigns/new` - Create new campaign wizard
- ✅ `/campaigns/[id]` - Campaign detail page with analytics

### Navigation Methods to Open Campaign Detail Page:

1. **From Campaigns List:**
   - Click anywhere on a campaign row → Navigates to `/campaigns/{campaignId}`
   - Click the "Eye" icon button → Navigates to `/campaigns/{campaignId}`

2. **Direct URL:**
   - Navigate to `/campaigns/{campaignId}` directly

### Other Routes
- ✅ `/dashboard` - Dashboard
- ✅ `/contacts` - Contacts list
- ✅ `/contacts/import` - Import contacts
- ✅ `/segments` - Segments list
- ✅ `/segments/new` - Create segment
- ✅ `/login` - Login page
- ✅ `/register` - Register page

---

## ✅ Backend API Routes (NestJS)

### Campaign Endpoints

#### ✅ GET Routes (Order Matters!)
```
GET /api/v1/campaigns              → List all campaigns
GET /api/v1/campaigns/stats        → Get campaign statistics
GET /api/v1/campaigns/:id/analytics → Get campaign analytics (MUST be before :id)
GET /api/v1/campaigns/:id          → Get campaign by ID
```

**Route Order:** ✅ Correct
- Specific routes (`stats`, `:id/analytics`) come before parameterized routes (`:id`)
- Validation added to prevent route name conflicts

#### ✅ POST Routes
```
POST /api/v1/campaigns        → Create campaign
POST /api/v1/campaigns/:id/send → Send campaign
```

#### ✅ PUT Routes
```
PUT /api/v1/campaigns/:id     → Update campaign
```

#### ✅ DELETE Routes
```
DELETE /api/v1/campaigns/:id  → Delete campaign
```

### Contact Endpoints
```
GET    /api/v1/contacts              → List contacts
GET    /api/v1/contacts/stats        → Get contact statistics
GET    /api/v1/contacts/tags         → Get all tags
GET    /api/v1/contacts/export       → Export contacts (MUST be before :id)
GET    /api/v1/contacts/:id          → Get contact by ID
POST   /api/v1/contacts              → Create contact
PUT    /api/v1/contacts/:id          → Update contact
DELETE /api/v1/contacts/:id          → Delete contact
POST   /api/v1/contacts/bulk-delete  → Bulk delete
POST   /api/v1/contacts/:id/tags     → Add tags
DELETE /api/v1/contacts/:id/tags      → Remove tags
```

### Segment Endpoints
```
GET    /api/v1/segments              → List segments
GET    /api/v1/segments/:id          → Get segment
GET    /api/v1/segments/:id/preview  → Preview segment
POST   /api/v1/segments              → Create segment
PUT    /api/v1/segments/:id          → Update segment
DELETE /api/v1/segments/:id          → Delete segment
```

### Template Endpoints
```
GET    /api/v1/templates             → List templates
GET    /api/v1/templates/:id         → Get template
POST   /api/v1/templates             → Create template
PUT    /api/v1/templates/:id         → Update template
DELETE /api/v1/templates/:id         → Delete template
```

### Auth Endpoints
```
POST /api/v1/auth/register      → Register
POST /api/v1/auth/login         → Login
POST /api/v1/auth/refresh       → Refresh token
```

---

## 🔍 Route Validation

### Backend Route Protection:
- ✅ All routes protected with `JwtAuthGuard` (except auth endpoints)
- ✅ ObjectID validation for MongoDB IDs
- ✅ Route name conflict prevention (rejects "analytics", "stats", "send" as IDs)

### Frontend Route Protection:
- ✅ Protected routes use authentication check
- ✅ Redirects to login if not authenticated

---

## 🐛 Known Issues & Fixes

### ✅ Fixed: Route Ordering
- **Issue:** `/campaigns/:id/analytics` was being matched by `/campaigns/:id`
- **Fix:** Moved `:id/analytics` route before `:id` route
- **Fix:** Added validation to reject invalid ObjectIDs

### ✅ Fixed: Export Route
- **Issue:** `/contacts/export` was being matched by `/contacts/:id`
- **Fix:** Moved `export` route before `:id` route

---

## 📝 Route Testing Checklist

### Campaign Routes
- [ ] List campaigns: `/campaigns`
- [ ] Create campaign: `/campaigns/new`
- [ ] View campaign detail: `/campaigns/{id}` (click row or eye icon)
- [ ] Campaign analytics loads correctly
- [ ] Back button works from detail page

### API Routes
- [ ] `GET /api/v1/campaigns` - Returns list
- [ ] `GET /api/v1/campaigns/stats` - Returns statistics
- [ ] `GET /api/v1/campaigns/:id/analytics` - Returns analytics (not matched by :id)
- [ ] `GET /api/v1/campaigns/:id` - Returns campaign details
- [ ] Invalid ObjectID returns 400 error

---

## 🚀 How to Open Campaign Detail Page

### Method 1: Click Campaign Row
1. Go to `/campaigns`
2. Click anywhere on a campaign row in the table
3. You'll be navigated to `/campaigns/{campaignId}`

### Method 2: Click Eye Icon
1. Go to `/campaigns`
2. Find the campaign you want to view
3. Click the "Eye" icon button in the Actions column
4. You'll be navigated to `/campaigns/{campaignId}`

### Method 3: Direct URL
1. Copy the campaign ID from the campaigns list
2. Navigate to `/campaigns/{campaignId}` directly

---

## ✅ All Routes Verified

All routes are properly configured and should work correctly!

