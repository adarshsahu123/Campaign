'use client';

import * as React from 'react';

export function Separator({ className }: { className?: string }) {
  return <div className={`h-px bg-border ${className || ''}`} />;
}


