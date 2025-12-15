# Error Handling & Recovery - Testing Guide

_Last updated: December 15, 2025_

## 🧪 Quick Testing Steps

### 1. Test Network Status Detection

#### Test Offline Detection
1. Open your app in browser: `http://localhost:3000`
2. Open browser DevTools (F12)
3. Go to **Network** tab
4. Select **Offline** from the throttling dropdown
5. **Expected:** You should see a red "You're offline" alert at the top
6. Try navigating or refreshing
7. **Expected:** Network status component should show offline indicator

#### Test Slow Connection Detection
1. In DevTools Network tab
2. Select **Slow 3G** or **Fast 3G** from throttling
3. **Expected:** If connection is slow enough, you may see a warning

#### Test Connection Recovery
1. While offline, wait a few seconds
2. Select **Online** from Network tab
3. **Expected:** Alert should show "Back online" message briefly

---

### 2. Test Error Boundary

#### Test Component Error
1. Create a test page or temporarily break a component:
   ```typescript
   // In any component, add:
   throw new Error('Test error boundary');
   ```
2. Navigate to that page
3. **Expected:** Error boundary should catch it and show error UI with:
   - Error message
   - "Try Again" button
   - "Go to Dashboard" button
   - "Reload Page" button
   - Technical details (in development)

#### Test Error Recovery
1. Click "Try Again" button
2. **Expected:** Error should reset, component re-renders
3. Click "Go to Dashboard"
4. **Expected:** Should navigate to `/dashboard`

---

### 3. Test API Error Handling

#### Test 401 (Unauthorized) Error
1. Open browser DevTools → Application → Local Storage
2. Delete `accessToken` key
3. Try to access any authenticated page (e.g., `/campaigns`)
4. **Expected:** 
   - Should see error toast: "Your session has expired. Please log in again."
   - Should redirect to `/login?reason=session_expired` after 2 seconds

#### Test 404 (Not Found) Error
1. Navigate to a non-existent resource: `/campaigns/non-existent-id`
2. **Expected:**
   - Error toast: "The requested resource was not found. It may have been deleted or moved."
   - Error state component with recovery options

#### Test 429 (Rate Limited) Error
1. Make rapid API calls (if you have rate limiting enabled)
2. **Expected:**
   - Error toast: "Too many requests. Please wait a moment before trying again."
   - Retry button should be available

#### Test 500 (Server Error)
1. Stop your API server: `Ctrl+C` in the API terminal
2. Try to perform any action (create campaign, load data, etc.)
3. **Expected:**
   - Error toast: "Server error. Our team has been notified. Please try again in a few moments."
   - Network error message
   - Retry option available

#### Test Network Error
1. Stop API server or set wrong API URL
2. Try to load data
3. **Expected:**
   - Error message: "Unable to connect to the server. Please check your internet connection and try again."
   - Network status indicator should show offline
   - Retry button available

---

### 4. Test Auto-Retry with Exponential Backoff

#### Test Retry Logic
1. Create a test component:
   ```typescript
   'use client';
   import { useState } from 'react';
   import { withRetry } from '@/lib/error-handler';
   import { api } from '@/lib/api-client';
   import { Button } from '@/components/ui/button';

   export function TestRetry() {
     const [attempts, setAttempts] = useState(0);
     
     const fetchWithRetry = withRetry(
       async () => {
         setAttempts(prev => prev + 1);
         // Simulate failure first 2 times
         if (attempts < 2) {
           throw new Error('Simulated failure');
         }
         return api.get('/campaigns');
       },
       {
         maxRetries: 3,
         retryDelay: 1000,
         exponentialBackoff: true,
         onRetry: (attempt) => {
           console.log(`Retry attempt ${attempt}`);
         },
       }
     );

     return (
       <Button onClick={async () => {
         try {
           await fetchWithRetry();
           console.log('Success!');
         } catch (error) {
           console.error('Failed after retries:', error);
         }
       }}>
         Test Retry
       </Button>
     );
   }
   ```
2. Add this to a test page
3. Click the button
4. **Expected:**
   - Should see retry attempts in console
   - Delays should increase exponentially (1s, 2s, 4s)
   - Should succeed on 3rd attempt

---

### 5. Test Graceful Degradation

#### Test Feature Degradation
1. Create a test component:
   ```typescript
   'use client';
   import { withGracefulDegradation } from '@/lib/graceful-degradation';
   import { api } from '@/lib/api-client';
   import { useState } from 'react';

   export function TestDegradation() {
     const [result, setResult] = useState(null);

     const loadAnalytics = async () => {
       const data = await withGracefulDegradation(
         () => api.get('/analytics/workspace'),
         {
           feature: 'analytics',
           fallback: () => {
             console.log('Using fallback: basic stats');
             return { basic: true, message: 'Using basic stats' };
           },
           silent: false,
         }
       );
       setResult(data);
     };

     return (
       <div>
         <button onClick={loadAnalytics}>Load Analytics</button>
         <pre>{JSON.stringify(result, null, 2)}</pre>
       </div>
     );
   }
   ```
2. Stop API server
3. Click the button
4. **Expected:**
   - Should see fallback executed
   - Should see basic stats instead of error
   - Error logged but not shown to user

---

### 6. Test Error Recovery Component

#### Test Enhanced Recovery
1. Create a test page with error:
   ```typescript
   'use client';
   import { ErrorRecovery } from '@/components/error-recovery';
   import { useState } from 'react';
   import { api } from '@/lib/api-client';

   export default function TestErrorRecovery() {
     const [error, setError] = useState<Error | null>(null);

     const triggerError = async () => {
       try {
         // This will fail if API is down
         await api.get('/nonexistent');
       } catch (err) {
         setError(err as Error);
       }
     };

     if (error) {
       return (
         <ErrorRecovery
           error={error}
           title="Failed to load data"
           onRetry={() => {
             setError(null);
             triggerError();
           }}
           recoveryActions={[
             { label: 'Clear Cache', action: () => localStorage.clear() },
             { label: 'Go Back', action: () => window.history.back() },
           ]}
           showDetails={true}
         />
       );
     }

     return (
       <div className="p-8">
         <button onClick={triggerError}>Trigger Error</button>
       </div>
     );
   }
   ```
2. Navigate to this page
3. Stop API server
4. Click "Trigger Error"
5. **Expected:**
   - Should see ErrorRecovery component
   - Should see recovery suggestions
   - Should see "Try Again" button
   - Should see custom recovery actions
   - Should see network status if offline

---

### 7. Test Error Logging

#### Test Structured Logging
1. Open browser console
2. Trigger any error (stop API, navigate to broken page, etc.)
3. In console, run:
   ```javascript
   // Access error logger (if exposed globally for testing)
   // Or check console for structured logs
   ```
4. **Expected:**
   - Should see structured error logs in console
   - Logs should include: timestamp, level, message, context, metadata

#### Test Error Tracking (Development)
1. Check browser console
2. Trigger errors
3. **Expected:**
   - Should see `[ErrorTracking]` logs
   - Should see error details with context
   - Should see "Sentry not available, using console logging" (if Sentry not configured)

---

### 8. Test Loading Error State

#### Test Enhanced Loading States
1. Use LoadingErrorState in any component:
   ```typescript
   import { LoadingErrorState } from '@/components/loading-error-state';
   import { useQuery } from '@tanstack/react-query';

   export function TestComponent() {
     const { data, error, isLoading } = useQuery({
       queryKey: ['test'],
       queryFn: () => api.get('/test'),
     });

     return (
       <LoadingErrorState
         isLoading={isLoading}
         error={error}
         useEnhancedRecovery={true}
         recoveryActions={[
           { label: 'Refresh', action: () => window.location.reload() },
         ]}
       >
         <div>Data: {JSON.stringify(data)}</div>
       </LoadingErrorState>
     );
   }
   ```
2. Stop API server
3. Navigate to this component
4. **Expected:**
   - Should show loading state first
   - Then show ErrorRecovery component with suggestions
   - Should have retry and recovery actions

---

## 🔧 Manual Testing Checklist

### Network Status
- [ ] Offline detection works
- [ ] Slow connection warning appears
- [ ] Connection restored message shows
- [ ] Network status component appears in dashboard

### Error Boundary
- [ ] Catches component errors
- [ ] Shows error UI
- [ ] "Try Again" resets error
- [ ] "Go to Dashboard" navigates
- [ ] "Reload Page" refreshes
- [ ] Technical details show in development

### API Errors
- [ ] 401 redirects to login
- [ ] 404 shows not found message
- [ ] 429 shows rate limit message with retry
- [ ] 500 shows server error message
- [ ] Network errors show connection message
- [ ] All errors show appropriate recovery options

### Auto-Retry
- [ ] Retries on retryable errors
- [ ] Exponential backoff works
- [ ] Max retries respected
- [ ] Retry callbacks fire
- [ ] Non-retryable errors don't retry

### Graceful Degradation
- [ ] Fallback executes on failure
- [ ] Feature degrades silently (if configured)
- [ ] Error logged but user sees fallback
- [ ] App continues working

### Error Recovery
- [ ] Shows context-aware suggestions
- [ ] Network status aware
- [ ] Custom recovery actions work
- [ ] Support contact link works (if applicable)
- [ ] Error details toggle works

### Error Logging
- [ ] Errors logged to console (development)
- [ ] Structured logs include context
- [ ] Error tracking initialized
- [ ] Logs can be exported

---

## 🎯 Quick Test Scenarios

### Scenario 1: Offline User
1. Go offline in DevTools
2. Try to create a campaign
3. **Expected:** Network status alert + error message + retry option

### Scenario 2: Server Down
1. Stop API server (`Ctrl+C`)
2. Try to load campaigns page
3. **Expected:** Error recovery component with suggestions + retry

### Scenario 3: Slow Connection
1. Set network to "Slow 3G"
2. Load analytics page
3. **Expected:** May see slow connection warning + longer load times

### Scenario 4: Component Crash
1. Add `throw new Error('Test')` to any component
2. Navigate to that page
3. **Expected:** Error boundary catches it + shows recovery UI

### Scenario 5: Rate Limited
1. Make many rapid API calls
2. **Expected:** Rate limit error + wait suggestion + retry option

---

## 🐛 Debugging Tips

### Check Error Logs
```javascript
// In browser console
// Check for [ErrorHandler], [ErrorTracking], [ErrorBoundary] logs
```

### Check Network Status
```javascript
// In browser console
navigator.onLine // Should be true/false
```

### Check Error Logger
```typescript
// In component
import { errorLogger } from '@/lib/error-logger';
const logs = errorLogger.getRecentLogs(10);
console.log(logs);
```

### Check Error Tracking
```typescript
// In component
import { errorTracking } from '@/lib/error-tracking';
// Check if initialized
console.log(errorTracking);
```

---

## ✅ Success Criteria

All tests pass if:
- ✅ Network status detects offline/online correctly
- ✅ Error boundary catches component errors
- ✅ API errors show user-friendly messages
- ✅ Retry logic works with exponential backoff
- ✅ Graceful degradation provides fallbacks
- ✅ Error recovery shows helpful suggestions
- ✅ Errors are logged and tracked
- ✅ User can recover from errors easily

---

## 📝 Notes

- All error handling is automatic - no code changes needed
- Network status component is already in dashboard layout
- Error tracking works without Sentry (uses console)
- Sentry is optional - only needed for production error tracking
- All features are backward compatible

