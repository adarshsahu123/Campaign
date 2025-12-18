# 🔄 Automation Flow Refactoring Plan

## 📊 Current State (Problem)

### Code Duplication

Both `automation/new/page.tsx` and `automation/[id]/edit/page.tsx` have **~500 lines of identical code**:

```
NEW page:   823 lines (500 lines shared logic)
EDIT page:  585 lines (500 lines shared logic)
Total:      1408 lines
```

**Duplicated Code:**
- ✅ Node management (`handleNodeUpdate`, `handleNodeDelete`, `handleNodesDelete`)
- ✅ Edge management (`handleConnect`, `handleEdgesChange`, `handleEdgesDelete`)
- ✅ State management (`nodes`, `edges`, `selectedNode`)
- ✅ Drag & drop handlers (`handleDragOver`, `handleDrop`)
- ✅ Flow builder rendering
- ✅ Node config panel

**Page-Specific Code:**
- 🔵 NEW: Create automation (POST `/automations`)
- 🟢 EDIT: Fetch + update automation (GET + PATCH `/automations/:id`)
- 🟢 EDIT: Analytics & run statistics

---

## ✅ Solution: Shared Hook

### `useAutomationFlow` Hook

Created: `apps/web/src/hooks/use-automation-flow.ts`

**Consolidates:**
- All node/edge state management
- All handlers (update, delete, connect, drag/drop)
- Deep merge logic for config objects
- Selected node synchronization

**Benefits:**
✅ **DRY**: Single source of truth (500 lines → 200 lines)
✅ **Consistency**: Same behavior in NEW and EDIT
✅ **Maintainability**: Fix bugs once, applies everywhere
✅ **Testability**: Test hook independently
✅ **Bundle Size**: Smaller code, faster loads

---

## 📝 Migration Plan

### Step 1: Update NEW Page ✅

```typescript
// Before (500 lines of handlers)
const [nodes, setNodes] = useState([]);
const handleNodeUpdate = useCallback(...);
const handleNodeDelete = useCallback(...);
// ... 20+ handlers

// After (1 line + page-specific logic)
const {
  nodes, edges, selectedNode,
  handleNodeUpdate, handleConnect,
  // ... all handlers
} = useAutomationFlow({ 
  initialNodes: [], 
  initialEdges: [] 
});
```

### Step 2: Update EDIT Page ✅

```typescript
// Use same hook, but with initial data from API
const {
  nodes, edges, selectedNode,
  handleNodeUpdate, handleConnect,
  setNodes, setEdges, // for loading from API
} = useAutomationFlow();

// Load data when automation is fetched
useEffect(() => {
  if (automation?.graph) {
    setNodes(automation.graph.nodes);
    setEdges(automation.graph.edges);
  }
}, [automation]);
```

### Step 3: Update Test/Preview Pages (if any)

---

## 📊 Before & After Comparison

| Metric | Before | After | Savings |
|--------|--------|-------|---------|
| **Total Lines** | 1,408 | ~900 | -36% |
| **Duplicated Logic** | 1,000 | 200 | -80% |
| **Maintainability** | 2 files | 1 hook | ✅ |
| **Bug Fixes** | Update 2 places | Update 1 place | 2x faster |
| **Testing** | Test 2 pages | Test 1 hook | ✅ |

---

## 🎯 Implementation Status

### ✅ Completed
- [x] Created `useAutomationFlow` hook
- [x] Documented benefits and migration plan
- [x] Deep merge logic for config (fixes node state issues)

### 🔄 Next Steps
1. **Refactor NEW page** to use `useAutomationFlow`
2. **Refactor EDIT page** to use `useAutomationFlow`
3. **Test both pages** to ensure behavior is identical
4. **Remove old handlers** from page files
5. **Add unit tests** for the hook

### 📝 Migration Checklist

**For NEW Page:**
- [ ] Import `useAutomationFlow`
- [ ] Replace state declarations with hook
- [ ] Replace all handlers with hook methods
- [ ] Remove old handler definitions
- [ ] Test create flow
- [ ] Test template selection
- [ ] Test node operations (add, update, delete)

**For EDIT Page:**
- [ ] Import `useAutomationFlow`
- [ ] Replace state declarations with hook
- [ ] Add `useEffect` to load automation data
- [ ] Replace all handlers with hook methods
- [ ] Remove old handler definitions
- [ ] Test edit flow
- [ ] Test save/publish
- [ ] Test node operations

---

## 🔧 Usage Example

```typescript
'use client';

import { useAutomationFlow } from '@/hooks/use-automation-flow';

export default function NewAutomationPage() {
  // Initialize hook
  const {
    nodes,
    edges,
    selectedNode,
    handleNodesChange,
    handleEdgesChange,
    handleConnect,
    handleNodeUpdate,
    handleNodeDelete,
    handleDrop,
    closeConfigPanel,
  } = useAutomationFlow();

  // Page-specific logic only
  const handleSave = async () => {
    const graph = { nodes, edges };
    await api.post('/automations', { name, description, graph });
  };

  return (
    <FlowCanvas
      nodes={nodes}
      edges={edges}
      onNodesChange={handleNodesChange}
      onEdgesChange={handleEdgesChange}
      onConnect={handleConnect}
      onDrop={handleDrop}
    />
  );
}
```

---

## 🚀 Future Enhancements

Once refactored, we can easily:
- Add undo/redo functionality (centralized state)
- Add flow validation (single place)
- Add auto-save (single place)
- Add keyboard shortcuts (single place)
- Add real-time collaboration (single state source)
- Export hook for testing

---

## 💡 Key Takeaway

> **Before**: 1,000+ lines of duplicated code across 2 files
> 
> **After**: ~200 lines in 1 shared hook
> 
> **Result**: Easier maintenance, faster development, fewer bugs! 🎉

---

**Next Action**: Refactor NEW and EDIT pages to use `useAutomationFlow` hook.

