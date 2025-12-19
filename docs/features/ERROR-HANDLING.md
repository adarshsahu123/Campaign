# Error Handling Guide

_Last updated: December 2024_

This guide covers the error handling system in VIZIQO, including error boundaries, error handlers, and recovery patterns.

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Error Boundary](#error-boundary)
3. [Error Handler Utility](#error-handler-utility)
4. [Error Handling Hook](#error-handling-hook)
5. [Error State Components](#error-state-components)
6. [Best Practices](#best-practices)
7. [Common Patterns](#common-patterns)

---

## 🎯 Overview

The error handling system provides:
- **Error Boundaries** - Catch React component errors
- **Centralized Error Handler** - User-friendly error messages
- **Error Recovery** - Retry mechanisms and fallback UI
- **Graceful Degradation** - Continue working when non-critical features fail

---

## 🛡️ Error Boundary

### Usage

Wrap components that might throw errors:

```tsx
import { ErrorBoundary } from '@/components/error-boundary';

<ErrorBoundary>
  <YourComponent />
</ErrorBoundary>
```

### Custom Fallback

```tsx
<ErrorBoundary
  fallback={<CustomErrorUI />}
  onError={(error, errorInfo) => {
    // Log to error tracking service
    console.error('Error caught:', error, errorInfo);
  }}
>
  <YourComponent />
</ErrorBoundary>
```

### Where to Use

- **Root Layout** - Catch all app-level errors
- **Dashboard Layout** - Catch dashboard-specific errors
- **Critical Components** - Wrap components that must not crash

---

## 🔧 Error Handler Utility

### Basic Usage

```tsx
import { handleError } from '@/lib/error-handler';

try {
  await api.post('/contacts', data);
} catch (error) {
  handleError(error, {
    title: 'Failed to create contact',
    showToast: true,
  });
}
```

### Get Error Message

```tsx
import { getErrorMessage } from '@/lib/error-handler';

const message = getErrorMessage(error);
// Returns user-friendly message based on error type
```

### Get Error Context

```tsx
import { getErrorContext } from '@/lib/error-handler';

const context = getErrorContext(error);
// Returns: { action, retryable, showRetry, redirectTo }
```

### Handle API Errors

```tsx
import { handleApiError } from '@/lib/error-handler';

const message = handleApiError(error, 'Default message');
// Returns status-specific error messages
```

### Retry Wrapper

```tsx
import { withRetry } from '@/lib/error-handler';

const fetchData = withRetry(
  async () => await api.get('/data'),
  {
    maxRetries: 3,
    retryDelay: 1000,
    onRetry: (attempt) => console.log(`Retry ${attempt}`),
  }
);
```

---

## 🎣 Error Handling Hook

### Usage

```tsx
import { useErrorHandler } from '@/hooks/use-error-handler';

function MyComponent() {
  const { handleError, handleApiError, retryableFetch } = useErrorHandler();

  const createContact = async (data: ContactData) => {
    try {
      await api.post('/contacts', data);
    } catch (error) {
      handleError(error, {
        title: 'Failed to create contact',
        onRetry: () => createContact(data),
      });
    }
  };

  // With retry
  const fetchData = retryableFetch(
    async () => await api.get('/data'),
    { maxRetries: 3 }
  );
}
```

---

## 🎨 Error State Components

### ErrorState Component

Display error UI with recovery options:

```tsx
import { ErrorState } from '@/components/error-state';

<ErrorState
  error={error}
  title="Failed to load contacts"
  description="Please try again"
  onRetry={() => refetch()}
  onGoHome={() => router.push('/dashboard')}
  showDetails={process.env.NODE_ENV === 'development'}
/>
```

### LoadingErrorState Component

Handle loading, error, and empty states:

```tsx
import { LoadingErrorState } from '@/components/loading-error-state';

<LoadingErrorState
  isLoading={isLoading}
  error={error}
  title="Failed to load data"
  onRetry={() => refetch()}
  emptyState={<EmptyState />}
>
  <YourContent />
</LoadingErrorState>
```

---

## ✅ Best Practices

### 1. Always Handle Errors

```tsx
// ❌ Bad
const data = await api.get('/data');

// ✅ Good
try {
  const data = await api.get('/data');
} catch (error) {
  handleError(error);
}
```

### 2. Use Error Boundaries for Component Errors

```tsx
// ❌ Bad - Component crashes entire app
function MyComponent() {
  throw new Error('Oops!');
}

// ✅ Good - Error caught by boundary
<ErrorBoundary>
  <MyComponent />
</ErrorBoundary>
```

### 3. Provide Recovery Options

```tsx
// ✅ Good - User can retry
handleError(error, {
  title: 'Failed to save',
  onRetry: () => saveData(),
});
```

### 4. Graceful Degradation

```tsx
// ✅ Good - Show empty state instead of crashing
try {
  const stats = await api.get('/stats');
  setStats(stats);
} catch (error) {
  handleError(error, { showToast: false });
  setStats(null); // Show empty state
}
```

### 5. Log Errors in Development

```tsx
if (process.env.NODE_ENV === 'development') {
  console.error('[Component] Error:', error);
}
```

---

## 📝 Common Patterns

### Pattern 1: API Call with Error Handling

```tsx
const { handleError } = useErrorHandler();

const createContact = async (data: ContactData) => {
  try {
    await api.post('/contacts', data);
    toast({ title: 'Contact created' });
  } catch (error) {
    handleError(error, {
      title: 'Failed to create contact',
      onRetry: () => createContact(data),
    });
  }
};
```

### Pattern 2: Query with Error State

```tsx
const { data, error, isLoading } = useQuery({
  queryKey: ['contacts'],
  queryFn: () => api.get('/contacts'),
});

return (
  <LoadingErrorState
    isLoading={isLoading}
    error={error}
    onRetry={() => refetch()}
  >
    <ContactsList data={data} />
  </LoadingErrorState>
);
```

### Pattern 3: Mutation with Error Handling

```tsx
const mutation = useMutation({
  mutationFn: (data) => api.post('/contacts', data),
  onError: (error) => {
    handleError(error, {
      title: 'Failed to create contact',
    });
  },
  onSuccess: () => {
    toast({ title: 'Contact created' });
  },
});
```

### Pattern 4: Retry with Exponential Backoff

```tsx
const fetchData = withRetry(
  async () => await api.get('/data'),
  {
    maxRetries: 3,
    retryDelay: 1000, // Base delay
    // Exponential backoff: 1s, 2s, 4s
  }
);
```

### Pattern 5: Graceful Degradation

```tsx
const [stats, setStats] = useState(null);

useEffect(() => {
  const fetchStats = async () => {
    try {
      const data = await api.get('/stats');
      setStats(data);
    } catch (error) {
      // Don't show toast - just use empty state
      handleError(error, { showToast: false });
      setStats(null); // Show empty state UI
    }
  };
  fetchStats();
}, []);

// Component handles null stats gracefully
return stats ? <StatsDisplay data={stats} /> : <EmptyStatsState />;
```

---

## 🎯 Error Types & Messages

### Network Errors
- **Failed to fetch** → "Unable to connect to the server. Please check your internet connection."
- **Timeout** → "The request took too long. Please try again."

### HTTP Status Codes
- **400** → "Invalid request. Please check your input and try again."
- **401** → "Your session has expired. Please log in again."
- **403** → "You do not have permission to perform this action."
- **404** → "The requested resource was not found."
- **409** → "This action conflicts with existing data. Please refresh and try again."
- **422** → "Validation failed. Please check your input."
- **429** → "Too many requests. Please wait a moment and try again."
- **500** → "Server error. Our team has been notified. Please try again later."
- **502/503/504** → "Service temporarily unavailable. Please try again in a moment."

---

## 🔍 Debugging

### Check Error Details

```tsx
if (process.env.NODE_ENV === 'development') {
  console.error('[Component] Error:', {
    error,
    message: getErrorMessage(error),
    context: getErrorContext(error),
  });
}
```

### Error Boundary Logs

Error boundaries automatically log errors in development mode. Check browser console for:
- Error message
- Component stack trace
- Error stack trace

---

## 🚀 Next Steps

1. **Error Tracking Integration** - Add Sentry/LogRocket
2. **Error Analytics** - Track error frequency and types
3. **User Feedback** - Allow users to report errors
4. **Offline Support** - Handle network errors gracefully
5. **Error Recovery** - Auto-retry with exponential backoff

---

## 📚 Related Documentation

- [API Client](./API-CLIENT.md)
- [Toast Notifications](./TOAST-SYSTEM.md)
- [Error Boundary (React Docs)](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)

---

**Need Help?** Check the error handler utility (`apps/web/src/lib/error-handler.ts`) for all available functions and options.
