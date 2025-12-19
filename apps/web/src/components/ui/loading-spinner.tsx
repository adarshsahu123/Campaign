import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
  /** Size of the spinner */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Optional message to display below spinner */
  message?: string;
  /** Apply center layout (default: true) */
  center?: boolean;
  /** Custom className for container */
  className?: string;
  /** Variant style */
  variant?: 'default' | 'border';
}

const sizeMap = {
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
  xl: 'w-12 h-12',
};

/**
 * Reusable loading spinner component
 * Replaces all custom loading implementations across the app
 * 
 * @example
 * // Simple spinner
 * <LoadingSpinner />
 * 
 * @example
 * // With message
 * <LoadingSpinner message="Loading contacts..." />
 * 
 * @example
 * // Border variant (old style)
 * <LoadingSpinner variant="border" size="lg" message="Loading..." />
 * 
 * @example
 * // Inline (not centered)
 * <LoadingSpinner center={false} size="sm" />
 */
export function LoadingSpinner({
  size = 'lg',
  message,
  center = true,
  className,
  variant = 'default',
}: LoadingSpinnerProps) {
  const spinner = variant === 'default' ? (
    <Loader2 className={cn('animate-spin text-primary', sizeMap[size])} />
  ) : (
    <div
      className={cn(
        'mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin',
        sizeMap[size]
      )}
    />
  );

  if (!center) {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        {spinner}
        {message && <span className="text-sm text-muted-foreground">{message}</span>}
      </div>
    );
  }

  return (
    <div className={cn('text-center py-12', className)}>
      <div className="flex flex-col items-center gap-4">
        {spinner}
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
      </div>
    </div>
  );
}

/**
 * Minimal inline loading spinner
 * Use when space is limited
 */
export function InlineSpinner({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  return <Loader2 className={cn('animate-spin text-muted-foreground', sizeMap[size])} />;
}

