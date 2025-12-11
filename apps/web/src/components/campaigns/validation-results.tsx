'use client';

import { AlertCircle, AlertTriangle, Info, CheckCircle2, X } from 'lucide-react';

export interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  field?: string;
  suggestion?: string;
}

export interface ValidationResultsProps {
  issues: ValidationIssue[];
  onClose?: () => void;
}

/**
 * Email Validation Results Component
 * 
 * Displays validation issues with color-coded severity:
 * - Errors (red): Blocking - campaign cannot be sent
 * - Warnings (yellow): Non-blocking - should fix but can proceed
 * - Info (blue): Informational - best practices
 */
export function ValidationResults({ issues, onClose }: ValidationResultsProps) {
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const infos = issues.filter((i) => i.severity === 'info');

  if (issues.length === 0) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="font-semibold text-green-900">All checks passed!</h4>
            <p className="text-sm text-green-700 mt-1">
              Your email looks good and is ready to send.
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="text-green-600 hover:text-green-800 transition-colors"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-semibold text-gray-900">Validation Results</h4>
          <p className="text-sm text-gray-600 mt-0.5">
            {errors.length > 0 && (
              <span className="text-red-600 font-medium">
                {errors.length} error{errors.length !== 1 ? 's' : ''}
              </span>
            )}
            {errors.length > 0 && warnings.length > 0 && <span>, </span>}
            {warnings.length > 0 && (
              <span className="text-amber-600 font-medium">
                {warnings.length} warning{warnings.length !== 1 ? 's' : ''}
              </span>
            )}
            {(errors.length > 0 || warnings.length > 0) && infos.length > 0 && <span>, </span>}
            {infos.length > 0 && (
              <span className="text-blue-600">
                {infos.length} suggestion{infos.length !== 1 ? 's' : ''}
              </span>
            )}
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Errors */}
      {errors.length > 0 && (
        <div className="space-y-2">
          {errors.map((issue, index) => (
            <div
              key={`error-${index}`}
              className="rounded-lg border border-red-200 bg-red-50 p-3"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-red-900">{issue.message}</span>
                    {issue.field && (
                      <span className="text-xs text-red-700 bg-red-100 px-2 py-0.5 rounded">
                        {issue.field}
                      </span>
                    )}
                  </div>
                  {issue.suggestion && (
                    <p className="text-sm text-red-700 mt-1">
                      💡 {issue.suggestion}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((issue, index) => (
            <div
              key={`warning-${index}`}
              className="rounded-lg border border-amber-200 bg-amber-50 p-3"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-amber-900">{issue.message}</span>
                    {issue.field && (
                      <span className="text-xs text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                        {issue.field}
                      </span>
                    )}
                  </div>
                  {issue.suggestion && (
                    <p className="text-sm text-amber-700 mt-1">
                      💡 {issue.suggestion}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Info/Suggestions */}
      {infos.length > 0 && (
        <div className="space-y-2">
          {infos.map((issue, index) => (
            <div
              key={`info-${index}`}
              className="rounded-lg border border-blue-200 bg-blue-50 p-3"
            >
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-blue-900">{issue.message}</span>
                    {issue.field && (
                      <span className="text-xs text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                        {issue.field}
                      </span>
                    )}
                  </div>
                  {issue.suggestion && (
                    <p className="text-sm text-blue-700 mt-1">
                      💡 {issue.suggestion}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Legend */}
      <div className="border-t border-gray-200 pt-3 mt-4">
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <span className="text-gray-600">
              <span className="font-medium text-red-600">Error:</span> Must fix to send
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <span className="text-gray-600">
              <span className="font-medium text-amber-600">Warning:</span> Should fix
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Info className="h-4 w-4 text-blue-600" />
            <span className="text-gray-600">
              <span className="font-medium text-blue-600">Info:</span> Best practice
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

