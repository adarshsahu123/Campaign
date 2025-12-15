# 📍 Where to Configure Email in Automation UI

This guide shows you exactly where to find and configure email settings in the automation flow builder.

---

## 🎯 Quick Steps

1. **Go to Automations Page**
   - Navigate to `/automation` in your dashboard
   - Click **Edit** on an automation card, or **Create Automation**

2. **Add an Action Node**
   - In the flow builder, you'll see a **Node Palette** on the left side
   - Drag an **Action** node onto the canvas, or click the **+** button

3. **Click on the Action Node**
   - Click on the action node you just added
   - The **Configuration Panel** will appear on the right side

4. **Configure Email**
   - In the right panel, select **"Send Email"** from the **Action Type** dropdown
   - The email configuration fields will appear below:
     - **Email Subject** - Enter your email subject line
     - **Email Content (HTML)** - Enter your HTML email content

---

## 📸 Visual Guide

### Step 1: Automation Edit Page Layout

```
┌─────────────────────────────────────────────────────────────┐
│  [Save] [Publish] [Test] [Pause]                           │
├──────────┬──────────────────────────────┬───────────────────┤
│          │                              │                   │
│  Node    │     Flow Canvas              │  Config Panel    │
│  Palette │     (Drag & Drop)            │  (Right Side)     │
│          │                              │                   │
│  [Trigger]│                              │                   │
│  [Action] │     ┌──────────┐            │  Configure Node  │
│  [Delay]  │     │  Node    │            │                   │
│  [Branch] │     └──────────┘            │  [Fields appear  │
│          │                              │   here when      │
│          │                              │   node selected]  │
└──────────┴──────────────────────────────┴───────────────────┘
```

### Step 2: After Clicking an Action Node

When you click on an **Action** node, the right panel shows:

```
┌─────────────────────────────────┐
│  Configure Node          [X]    │
├─────────────────────────────────┤
│  Label:                         │
│  [Action Node Label]            │
│                                 │
│  Action Type:                   │
│  [Send Email ▼]                 │
│                                 │
│  Email Subject:                 │
│  [Welcome to our platform!]    │
│                                 │
│  Email Content (HTML):          │
│  ┌─────────────────────────┐   │
│  │ <h1>Welcome {{firstName}}!│   │
│  │ </h1>                    │   │
│  │ <p>Thank you for...     │   │
│  │ </p>                     │   │
│  └─────────────────────────┘   │
│                                 │
│  Use HTML format. Variables:   │
│  {{firstName}}, {{lastName}},   │
│  {{email}}                      │
└─────────────────────────────────┘
```

---

## 🔍 Detailed Location

### Where is the Configuration Panel?

**Location:** Right side of the automation flow builder

**When it appears:**
- ✅ When you **click on any node** in the flow
- ✅ Shows different fields based on node type
- ✅ For Action nodes with "Send Email" selected, shows email fields

**When it's hidden:**
- ❌ When no node is selected (shows "Automation Details" instead)
- ❌ When you click outside the node

### How to Open Email Configuration

1. **Find the Action Node:**
   - Look for a node in your flow that says "Action" or has a mail icon
   - If you don't have one, add it from the Node Palette (left side)

2. **Click the Node:**
   - Simply click anywhere on the action node
   - The node will be highlighted/selected

3. **Right Panel Opens:**
   - The Configuration Panel automatically appears on the right
   - It shows "Configure Node" as the title

4. **Select "Send Email":**
   - In the panel, find the **"Action Type"** dropdown
   - Select **"Send Email"** from the list
   - The email fields will appear below

5. **Fill in Email Details:**
   - **Email Subject:** Type your subject line
   - **Email Content (HTML):** Type your HTML email content

---

## 📋 Step-by-Step with Screenshots Description

### 1. Open Automation Editor
- Go to `/automation` page
- Click **Edit** button on an automation card

### 2. Add Action Node
- In the **Node Palette** (left sidebar), find **Action**
- Drag it onto the canvas, or click **+** button and select Action

### 3. Click the Action Node
- Click on the action node you just added
- The node should be highlighted/selected

### 4. Configuration Panel Appears
- On the **right side**, you'll see a panel titled "Configure Node"
- This panel shows configuration options for the selected node

### 5. Select "Send Email"
- In the panel, find the dropdown labeled **"Action Type"**
- Click it and select **"Send Email"**

### 6. Email Fields Appear
- After selecting "Send Email", two new fields appear:
  - **Email Subject** (text input)
  - **Email Content (HTML)** (large textarea)

### 7. Enter Email Details
- Type your email subject in the **Email Subject** field
- Type your HTML email content in the **Email Content** field
- You can use variables: `{{firstName}}`, `{{lastName}}`, `{{email}}`

### 8. Save Configuration
- The configuration is saved automatically when you:
  - Click outside the panel
  - Click the X button to close
  - Click on another node

---

## 🎨 UI Elements Explained

### Node Palette (Left Side)
- Contains all available node types
- Drag nodes from here onto the canvas
- Or use the **+** button to add nodes

### Flow Canvas (Center)
- Where you build your automation flow
- Drag nodes here and connect them
- Click nodes to configure them

### Configuration Panel (Right Side)
- Appears when you select a node
- Shows different fields based on node type
- For Action → Send Email, shows:
  - Label field
  - Action Type dropdown
  - Email Subject field
  - Email Content (HTML) textarea

---

## 💡 Tips

1. **Can't see the panel?**
   - Make sure you've clicked on a node
   - Check that the right side panel is visible (not collapsed)

2. **Email fields not showing?**
   - Make sure you selected **"Send Email"** from the Action Type dropdown
   - The fields only appear when Action Type is set to "SEND_EMAIL"

3. **Panel closed?**
   - Click on the node again to reopen it
   - Or click the X button was clicked - just click the node again

4. **Multiple nodes?**
   - Only one node can be configured at a time
   - Click on different nodes to configure them individually

---

## 🔄 Quick Reference

| Action | Location |
|--------|----------|
| Add Action Node | Left sidebar (Node Palette) |
| Configure Node | Click on the node |
| Email Fields | Right panel → Action Type → Send Email |
| Save Config | Automatic (or click outside panel) |

---

**Last Updated:** 2024
**Version:** 1.0
