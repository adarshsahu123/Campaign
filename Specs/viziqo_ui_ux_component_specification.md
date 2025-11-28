# VIZIQO – UI/UX & Component Specification

_Last updated: 28 Nov 2025_

This document defines the full visual system, layout patterns, and component structure for the VIZIQO platform, inspired by Constant Contact but modernized for India.

---

# 1) Design Principles
### 1. Clean & Calm
Lots of whitespace, soft colors, familiar layout.

### 2. Mobile Responsive First
Every page works on mobile/tablet.

### 3. Indian User Friendly
Clear labels, minimal jargon, bright accents.

### 4. Modular Components
Use ShadCN + Tailwind for reusability.

### 5. Accessibility
Keyboard navigable, ARIA roles, color contrast.

---

# 2) Visual Language
### 2.1 Colors
- Primary: Indigo/Blue gradient
- Secondary: Teal & Purple
- Background: Light & Dark modes
- Status colors: Green (success), Amber (warning), Red (error)

### 2.2 Typography
- Inter / Poppins
- Heading scale: 32/24/20/16
- Body: 14–16px

### 2.3 Shadows & Rounding
- Rounded-xl or 2xl for cards
- Soft ambient shadows

### 2.4 Icons
- Lucide icons

---

# 3) Layout Structure
### 3.1 Navigation Layout
- Left sidebar
- Top header with account selector, search, notifications
- Main content area with max width

### 3.2 Dashboard Layout
- Channel cards (Email, SMS, WA)
- Credits widget
- Recent campaigns
- Deliverability score
- Getting started checklist

---

# 4) Components Library (ShadCN)
### 4.1 Inputs
- TextInput
- PhoneInput (+91 auto)
- EmailInput
- TagsInput
- Select, MultiSelect
- DatePicker
- FileUpload (CSV/XLSX)

### 4.2 Buttons
- Primary, Secondary
- IconButton
- GhostButton
- CTA-wide button

### 4.3 Cards & Containers
- Card
- MetricCard
- EmptyState placeholder
- Stepper/Progress

### 4.4 Notifications
- Toasts (non-intrusive)
- Alerts (success/info/warning/error)

### 4.5 Tables
- Virtualized table for large contact lists
- Pagination, sorting, filters

### 4.6 Modals & Dialogs
- Template picker
- Campaign preview
- Segment builder

### 4.7 Tabs & Accordions
- Channel tabs
- Campaign details tabs

---

# 5) Major Feature Screens

## 5.1 Contacts Page
- Table with name, phone, email, tags
- Filters (tags, source, city, consent flags)
- Import wizard
- Profile sidebar drawer on row click

## 5.2 Segment Builder
- Rule-based editor (AND/OR)
- Live preview of count
- Syntax: field + operator + value

## 5.3 Campaign Creation Wizard
1. Choose Channel
2. Choose Template
3. Edit Content
4. Select Audience
5. Review
6. Schedule/Send

### Email Editor
- Drag-drop blocks
- Mobile preview
- Save template

### SMS Editor
- DLT template selector
- Variables preview
- Character counter

### WhatsApp Editor
- Template selection with variable inputs
- Media attachments

---

# 6) Automation Canvas (Visual Flow Builder)
- Node palette left
- Canvas center with drag/move/zoom
- Right panel: node settings
- Mini-map (bottom right)
- Snap-to-grid
- Highlight active nodes during test

Node types visually distinct:
- Trigger = Green
- Actions = Blue
- Delay = Yellow
- Branch = Purple

---

# 7) Form & Landing Page Builder
- Drag-drop: Heading, Paragraph, Input, Phone, Email, Multi-select, File upload
- Style panel: colors, spacing, image background
- Publish → Automatic hosted URL
- Submission → automation

---

# 8) WhatsApp Inbox UI
- Left: Conversation list
- Center: Messages
- Right: Contact profile, tags, notes

Features:
- Quick replies
- Assign to agent
- Search messages
- Chatbot steps preview

---

# 9) Reports & Analytics UI
- Line charts (sent, delivered, opens)
- Bar charts (top campaigns)
- Heatmap for best time to send
- Filters: last 7 days, 30 days, custom
- Export CSV/PDF

---

# 10) Settings & Admin UI
### Workspace Settings
- Channels (email/SMS/WA)
- Domain verification
- DLT setup
- BSP connection
- Team members

### Billing Settings
- Plan details
- Credits wallet
- GST invoice downloads

### Integrations
- Shopify, WooCommerce, Razorpay, Zoho

---

# 11) Responsive Behavior
- Sidebar collapses on mobile
- Editors adapt to vertical screen
- Touch-friendly drag-drop

---

# 12) Performance Guidelines
- Lazy load heavy modules
- Image optimization
- Virtualized lists
- Prefetch next step in wizards

---

# 13) Accessibility
- All UI components ARIA-compliant
- Keyboard shortcuts for inbox
- High contrast mode

---

# 14) Design System Tokens
- Colors, spacing, shadows, typography as global tokens
- Dark/light mode tokens

---

# 15) Future Enhancements
- Inline suggestions from AI in editors
- Template marketplace UI
- Collab mode (multi-cursor editing)

---

**End of UI/UX & Component Specification**

