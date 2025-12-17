'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery, useMutation } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';

interface FormField {
  id: string;
  type: 'text' | 'email' | 'phone' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'number' | 'date';
  label: string;
  placeholder?: string;
  required?: boolean;
  options?: string[];
}

interface FormStyles {
  primaryColor?: string;
  backgroundColor?: string;
  borderRadius?: string;
}

const getAccentColor = (primary: string, dark: boolean) => {
  // Return a semi-transparent version of primary for borders
  return dark ? '#45475a' : primary + '40';
};

const isDarkBg = (bg?: string) => bg === '#1e1e2e' || bg === '#313244';

interface Form {
  id: string;
  name: string;
  description?: string;
  fields: FormField[];
  styles: FormStyles;
  successMessage: string;
  redirectUrl?: string;
}

export default function PublicFormPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [formData, setFormData] = useState<Record<string, any>>({});
  const [submitted, setSubmitted] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Fetch form by slug (public endpoint)
  const { data: form, isLoading, error } = useQuery<Form>({
    queryKey: ['public-form', slug],
    queryFn: async () => {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const response = await fetch(`${API_URL}/api/v1/forms/slug/${slug}`);
      if (!response.ok) {
        throw new Error('Form not found');
      }
      return response.json();
    },
    enabled: !!slug,
  });

  // Submit mutation
  const submitMutation = useMutation({
    mutationFn: async () => {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const response = await fetch(`${API_URL}/api/v1/forms/${form?.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: formData }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Submission failed');
      }
      return response.json();
    },
    onSuccess: (data) => {
      setSubmitted(true);
      setSuccessMessage(data.successMessage || form?.successMessage || 'Thank you for your submission!');
      if (data.redirectUrl) {
        setTimeout(() => {
          window.location.href = data.redirectUrl;
        }, 2000);
      }
    },
  });

  const updateField = (fieldId: string, value: any) => {
    setFormData({ ...formData, [fieldId]: value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate required fields
    if (form) {
      for (const field of form.fields) {
        if (field.required && !formData[field.id]) {
          alert(`Please fill in ${field.label}`);
          return;
        }
      }
    }

    submitMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground">Form not found or is no longer available.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    const primaryColor = form.styles?.primaryColor || '#3b82f6';
    const bgColor = form.styles?.backgroundColor || '#f8fafc';
    const dark = isDarkBg(bgColor);
    const accentColor = getAccentColor(primaryColor, dark);
    
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{ 
          background: dark 
            ? 'linear-gradient(135deg, #1e1e2e 0%, #2d2d3f 100%)'
            : `linear-gradient(135deg, ${bgColor} 0%, ${accentColor} 100%)`,
        }}
      >
        <div 
          className="w-full max-w-md p-8 text-center shadow-2xl"
          style={{ 
            backgroundColor: dark ? '#313244' : '#ffffff',
            borderRadius: '16px',
          }}
        >
          <div
            className="mx-auto w-20 h-20 rounded-full flex items-center justify-center mb-6"
            style={{ backgroundColor: `${primaryColor}20` }}
          >
            <CheckCircle2
              className="h-10 w-10"
              style={{ color: primaryColor }}
            />
          </div>
          <h2 
            className="text-2xl font-bold mb-3"
            style={{ color: dark ? '#ffffff' : '#1f2937' }}
          >
            Thank You!
          </h2>
          <p style={{ color: dark ? '#a1a1aa' : '#6b7280' }}>
            {successMessage}
          </p>
        </div>
      </div>
    );
  }

  const primaryColor = form.styles?.primaryColor || '#3b82f6';
  const bgColor = form.styles?.backgroundColor || '#f8fafc';
  const borderRadius = form.styles?.borderRadius || '12px';
  const dark = isDarkBg(bgColor);
  const accentColor = getAccentColor(primaryColor, dark);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/50">
      <div
        className="w-full max-w-lg p-6 transition-colors"
        style={{ 
          backgroundColor: bgColor,
          borderRadius,
        }}
      >
        {/* Form Header - matches preview exactly */}
        <div 
          className="mb-6 pb-4 border-b"
          style={{ borderColor: accentColor }}
        >
          <h2 
            className="text-xl font-bold mb-1"
            style={{ color: dark ? '#fff' : '#1f2937' }}
          >
            {form.name}
          </h2>
          {form.description && (
            <p 
              className="text-sm"
              style={{ color: dark ? '#a1a1aa' : '#6b7280' }}
            >
              {form.description}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {form.fields.map((field) => (
            <div key={field.id}>
              <label 
                className="mb-2 block font-medium"
                style={{ color: dark ? '#e4e4e7' : '#374151' }}
              >
                {field.label}
                {field.required && (
                  <span style={{ color: primaryColor }} className="ml-1">*</span>
                )}
              </label>

              {field.type === 'textarea' ? (
                <textarea
                  placeholder={field.placeholder}
                  value={formData[field.id] || ''}
                  onChange={(e) => updateField(field.id, e.target.value)}
                  required={field.required}
                  rows={3}
                  className="w-full px-4 py-3 border-2 transition-colors focus:outline-none"
                  style={{
                    backgroundColor: dark ? '#313244' : '#fff',
                    borderColor: accentColor,
                    borderRadius,
                    color: dark ? '#fff' : '#1f2937',
                  }}
                />
              ) : field.type === 'select' ? (
                <select
                  value={formData[field.id] || ''}
                  onChange={(e) => updateField(field.id, e.target.value)}
                  required={field.required}
                  className="w-full px-4 py-3 border-2 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: dark ? '#313244' : '#fff',
                    borderColor: accentColor,
                    borderRadius,
                    color: dark ? '#a1a1aa' : '#6b7280',
                  }}
                >
                  <option value="">{field.placeholder || 'Select...'}</option>
                  {(field.options || []).map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              ) : field.type === 'radio' ? (
                <div className="space-y-2 mt-1">
                  {(field.options || []).map((opt, i) => (
                    <label key={opt} className="flex items-center gap-3 cursor-pointer">
                      <div 
                        className="w-5 h-5 rounded-full border-2 flex items-center justify-center"
                        style={{ borderColor: primaryColor }}
                      >
                        {formData[field.id] === opt && (
                          <div 
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: primaryColor }}
                          />
                        )}
                      </div>
                      <input
                        type="radio"
                        name={field.id}
                        value={opt}
                        checked={formData[field.id] === opt}
                        onChange={(e) => updateField(field.id, e.target.value)}
                        required={field.required}
                        className="sr-only"
                      />
                      <span 
                        className="text-sm"
                        style={{ color: dark ? '#e4e4e7' : '#374151' }}
                      >
                        {opt}
                      </span>
                    </label>
                  ))}
                </div>
              ) : field.type === 'checkbox' ? (
                <label className="flex items-center gap-3 cursor-pointer mt-1">
                  <div 
                    className="w-5 h-5 rounded border-2 flex items-center justify-center"
                    style={{ 
                      borderColor: primaryColor,
                      backgroundColor: formData[field.id] ? primaryColor : 'transparent',
                    }}
                  >
                    {formData[field.id] && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                  <input
                    type="checkbox"
                    checked={formData[field.id] || false}
                    onChange={(e) => updateField(field.id, e.target.checked)}
                    required={field.required}
                    className="sr-only"
                  />
                  <span 
                    className="text-sm"
                    style={{ color: dark ? '#e4e4e7' : '#374151' }}
                  >
                    {field.placeholder || field.label}
                  </span>
                </label>
              ) : (
                <input
                  type={
                    field.type === 'email'
                      ? 'email'
                      : field.type === 'phone'
                      ? 'tel'
                      : field.type === 'number'
                      ? 'number'
                      : field.type === 'date'
                      ? 'date'
                      : 'text'
                  }
                  placeholder={field.placeholder}
                  value={formData[field.id] || ''}
                  onChange={(e) => updateField(field.id, e.target.value)}
                  required={field.required}
                  className="w-full px-4 py-3 border-2 transition-colors focus:outline-none"
                  style={{
                    backgroundColor: dark ? '#313244' : '#fff',
                    borderColor: accentColor,
                    borderRadius,
                    color: dark ? '#fff' : '#1f2937',
                  }}
                />
              )}
            </div>
          ))}

          {submitMutation.error && (
            <p className="text-sm px-4 py-3 rounded-lg" style={{ backgroundColor: '#fef2f2', color: '#dc2626' }}>
              {(submitMutation.error as Error).message || 'Something went wrong. Please try again.'}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-3 px-6 font-semibold text-white transition-all hover:opacity-90 disabled:opacity-50 mt-6"
            style={{ 
              backgroundColor: primaryColor,
              borderRadius,
              boxShadow: `0 4px 14px ${primaryColor}40`,
            }}
            disabled={submitMutation.isPending}
          >
            {submitMutation.isPending ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Submitting...
              </span>
            ) : (
              'Submit'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

