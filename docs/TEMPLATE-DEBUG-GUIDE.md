# 🔍 Template Loading - Debug Guide

## 📝 What I Just Added

Added extensive console logging to track exactly what's happening:

### Templates Page Logs:
- 📝 Storing template: {name}
- 📦 Template has {X} blocks
- 📄 Subject: {subject}
- ✅ Stored in window.__VIZIQO_TEMPLATE_DATA__
- 🚀 Navigating to campaign wizard...

### Campaign Page Logs:
- 🔍 Campaign page loaded, useTemplate: {true/false}
- 📥 Attempting to load template from window...
- 📦 Template data from window: {data}
- ✅ Loading template with {X} blocks
- ✅ Template loaded successfully!

---

## 🧪 Testing Steps

### 1. **Open Browser DevTools**
   - Press `F12` or `Ctrl+Shift+I`
   - Click on "Console" tab
   - Clear console (trash icon)

### 2. **Go to Templates Page**
   ```
   http://localhost:3000/templates
   ```
   - Hard refresh: `Ctrl+F5` (clears cache)

### 3. **Click "Use Template"**
   - Click on any template
   - Click "Use Template" button
   - **Watch the console logs!**

### 4. **Expected Console Output**

**On Templates Page:**
```
📝 Storing template: Welcome Email
📦 Template has 7 blocks
📄 Subject: Welcome to {{companyName}}! 🎉
✅ Stored in window.__VIZIQO_TEMPLATE_DATA__
🚀 Navigating to campaign wizard...
```

**On Campaign Page:**
```
🔍 Campaign page loaded, useTemplate: true, isEditMode: false
📥 Attempting to load template from window...
📦 Template data from window: {subject: "...", blocks: Array(7), timestamp: ...}
✅ Loading template with 7 blocks
📄 Subject: Welcome to {{companyName}}! 🎉
✅ Template loaded successfully!
🧹 Cleaned up window.__VIZIQO_TEMPLATE_DATA__
```

---

## ❌ If You See Errors

### Error 1: "Template data not found"
**Console shows:**
```
❌ No template data found in window.__VIZIQO_TEMPLATE_DATA__
```

**Possible causes:**
1. Page was hard refreshed (F5) after navigation
2. Browser blocking window variables
3. Navigation issue

**Fix:**
- Don't refresh after clicking "Use Template"
- Check browser console for other errors
- Try a different browser

### Error 2: "Invalid template data structure"
**Console shows:**
```
❌ Invalid template data structure: {blocks: undefined}
```

**Possible causes:**
1. Template JSON is malformed
2. API returned wrong data

**Fix:**
- Check API response: http://localhost:4000/api/v1/templates/system/all
- Should return array of templates with `blocks` field

### Error 3: Nothing happens
**Console shows:**
```
🔍 Campaign page loaded, useTemplate: false
```

**Possible causes:**
1. URL parameter not set correctly
2. Router navigation failed

**Fix:**
- Check URL should be: `/campaigns/new?channel=EMAIL&useTemplate=true`
- Try clicking the button again

---

## 🐛 Common Issues & Fixes

### Issue 1: Old Code Running
**Symptom:** No console logs appearing

**Fix:**
```bash
# Hard refresh in browser
Ctrl + F5

# Or restart dev server
# Press Ctrl+C in terminal
pnpm dev
```

### Issue 2: Templates Not Loading from API
**Symptom:** Empty templates array

**Fix:**
```bash
# Check API endpoint directly
http://localhost:4000/api/v1/templates/system/all

# Should return 8 templates
# If empty, restart API server
```

### Issue 3: Window Variable Not Persisting
**Symptom:** Window variable is `undefined` on campaign page

**Fix:**
This might be a Next.js routing issue. Let me know and I'll implement a different approach.

---

## 📊 What to Share

If it's still not working, please share:

1. **Console logs** (screenshot or copy/paste)
2. **Any error messages** (red text in console)
3. **URL in address bar** when you reach campaign page
4. **API response** from: http://localhost:4000/api/v1/templates/system/all

---

## 🎯 Quick Test

**In browser console** (F12), try this:

```javascript
// On templates page, after clicking "Use Template"
console.log('Window data:', window.__VIZIQO_TEMPLATE_DATA__);

// Should show: {subject: "...", blocks: Array(...), timestamp: ...}
```

---

## 🔧 Alternative Fix (If Nothing Works)

If window variables don't work, I can implement:
1. **API-based approach** - Store template ID, fetch from backend
2. **Next.js state** - Use Next.js app state
3. **Query string** - Base64 encode smaller template data

Let me know what the console shows! 🚀


