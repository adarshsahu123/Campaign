# Shared Components

Reusable UI components used across the VIZIQO application to maintain consistency and reduce code duplication.

## Components

### 📧 EmailPreview

A reusable component for displaying email HTML content with an optional subject line.

**Props:**
```typescript
interface EmailPreviewProps {
  html: string;           // Email HTML content
  subject?: string;       // Optional subject line
  className?: string;     // Additional CSS classes
  height?: string;        // Iframe height (default: '600px')
  showSubject?: boolean;  // Show subject line (default: true)
}
```

**Usage:**
```tsx
import { EmailPreview } from '@/components/shared';

<EmailPreview 
  html={emailHtml} 
  subject="Welcome to VIZIQO" 
  showSubject={true}
/>
```

**Used In:**
- Automation Email Preview
- Campaign Email Preview
- Email Builder Preview
- Template Preview

---

### 📱 PhoneMockup

A realistic phone mockup for previewing SMS and WhatsApp messages.

**Props:**
```typescript
interface PhoneMockupProps {
  type: 'sms' | 'whatsapp';  // Message type
  content: string;            // Message content
  className?: string;         // Additional CSS classes
}
```

**Usage:**
```tsx
import { PhoneMockup } from '@/components/shared';

// SMS Preview
<PhoneMockup type="sms" content="Your OTP is 123456" />

// WhatsApp Preview
<PhoneMockup type="whatsapp" content="Hello! Thanks for contacting us." />
```

**Features:**
- **SMS**: iOS-style message bubble with status bar
- **WhatsApp**: Authentic WhatsApp UI with chat background
- Responsive design
- Realistic phone frame with shadows

**Used In:**
- Automation SMS Preview
- Automation WhatsApp Preview
- Future: Campaign SMS/WhatsApp previews

---

## Benefits

✅ **Consistency** - Same preview experience across all features
✅ **DRY Principle** - No code duplication
✅ **Easy Maintenance** - Update once, applies everywhere
✅ **Testability** - Single source of truth for tests
✅ **Performance** - Smaller bundle size

---

## Adding New Shared Components

1. Create component in `apps/web/src/components/shared/`
2. Export it in `index.ts`
3. Document it in this README
4. Use it across the app!

---

## Migration Status

| Feature | Status | Component Used |
|---------|--------|----------------|
| Automation Email | ✅ Migrated | `EmailPreview`, `PhoneMockup` |
| Campaign Email Preview | ✅ Migrated | `EmailPreview` |
| Email Builder Preview | ✅ Migrated | `EmailPreview` |
| Template Preview | ✅ Migrated | `generateEmailHtml` (shared utility) |
| Send Test Email | 🔄 To migrate | - |

---

## Future Enhancements

- [ ] Add mobile/desktop toggle for EmailPreview
- [ ] Add variable highlighting for preview
- [ ] Add dark mode support for phone mockups
- [ ] Add copy-to-clipboard for preview content
- [ ] Add send test button integration

