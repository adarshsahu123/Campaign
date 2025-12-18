import React, { Suspense } from 'react';
import { LoadingSpinner } from './loading-spinner';

interface PageSuspenseProps {
  /** Child content to render after loading */
  children: React.ReactNode;
  /** Custom loading message */
  loadingMessage?: string;
  /** Use padding wrapper (default: true) */
  withPadding?: boolean;
}

/**
 * Reusable Suspense wrapper for pages
 * Provides consistent loading UI across all pages
 * 
 * @example
 * export default function MyPage() {
 *   return (
 *     <PageSuspense loadingMessage="Loading data...">
 *       <MyPageContent />
 *     </PageSuspense>
 *   );
 * }
 */
export function PageSuspense({
  children,
  loadingMessage = 'Loading...',
  withPadding = true,
}: PageSuspenseProps) {
  const fallback = withPadding ? (
    <div className="p-6">
      <LoadingSpinner message={loadingMessage} />
    </div>
  ) : (
    <LoadingSpinner message={loadingMessage} />
  );

  return <Suspense fallback={fallback}>{children}</Suspense>;
}

/**
 * Minimal Suspense wrapper without padding
 * Use for nested components or modal content
 */
export function ComponentSuspense({
  children,
  loadingMessage,
}: {
  children: React.ReactNode;
  loadingMessage?: string;
}) {
  return (
    <Suspense fallback={<LoadingSpinner size="md" message={loadingMessage} center={false} />}>
      {children}
    </Suspense>
  );
}

