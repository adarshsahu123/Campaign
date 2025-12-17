'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  Plus,
  Trash2,
  GripVertical,
  Save,
  Eye,
  Settings,
  Palette,
} from 'lucide-react';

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
  fontFamily?: string;
  borderRadius?: string;
  buttonStyle?: 'filled' | 'outlined' | 'text';
}

interface Form {
  id: string;
  name: string;
  description?: string;
  slug: string;
  fields: FormField[];
  styles: FormStyles;
  successMessage: string;
  redirectUrl?: string;
  createContacts: boolean;
  autoTags: string[];
  isPublished: boolean;
}

const fieldTypes = [
  { value: 'text', label: 'Text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'textarea', label: 'Long Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown' },
  { value: 'radio', label: 'Radio Buttons' },
  { value: 'checkbox', label: 'Checkbox' },
];

const themePresets = [
  { name: 'Blue', primary: '#3b82f6', bg: '#f8fafc', accent: '#dbeafe' },
  { name: 'Purple', primary: '#8b5cf6', bg: '#faf5ff', accent: '#ede9fe' },
  { name: 'Green', primary: '#10b981', bg: '#f0fdf4', accent: '#d1fae5' },
  { name: 'Orange', primary: '#f97316', bg: '#fff7ed', accent: '#fed7aa' },
  { name: 'Pink', primary: '#ec4899', bg: '#fdf2f8', accent: '#fce7f3' },
  { name: 'Slate', primary: '#475569', bg: '#f8fafc', accent: '#e2e8f0' },
  { name: 'Dark', primary: '#6366f1', bg: '#1e1e2e', accent: '#313244' },
];

const generateId = () => Math.random().toString(36).substring(2, 9);

// Helper to get accent color from primary
const getAccentColor = (primary: string, dark: boolean) => {
  if (dark) return '#313244';
  // Find matching theme preset
  const theme = themePresets.find(t => t.primary === primary);
  return theme?.accent || '#dbeafe';
};

export default function EditFormPage() {
  const router = useRouter();
  const params = useParams();
  const formId = params.id as string;
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const workspaceId = workspace?.id;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [slug, setSlug] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [redirectUrl, setRedirectUrl] = useState('');
  const [createContacts, setCreateContacts] = useState(true);
  const [autoTags, setAutoTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [isPublished, setIsPublished] = useState(false);
  const [fields, setFields] = useState<FormField[]>([]);
  const [styles, setStyles] = useState<FormStyles>({
    primaryColor: '#3b82f6',
    backgroundColor: '#f8fafc',
    borderRadius: '12px',
    buttonStyle: 'filled',
  });
  const [accentColor, setAccentColor] = useState('#dbeafe');

  // Fetch form
  const { data: form, isLoading } = useQuery<Form>({
    queryKey: ['form', formId, workspaceId],
    queryFn: async () => {
      return api.get(`/forms/${formId}?workspaceId=${workspaceId}`);
    },
    enabled: !!workspaceId && !!formId,
  });

  // Load form data
  useEffect(() => {
    if (form) {
      setName(form.name);
      setDescription(form.description || '');
      setSlug(form.slug);
      setSuccessMessage(form.successMessage || 'Thank you for your submission!');
      setRedirectUrl(form.redirectUrl || '');
      setCreateContacts(form.createContacts !== false);
      setAutoTags(form.autoTags || []);
      setIsPublished(form.isPublished);
      setFields(form.fields || []);
      const formStyles = form.styles || {};
      setStyles({
        primaryColor: formStyles.primaryColor || '#3b82f6',
        backgroundColor: formStyles.backgroundColor || '#f8fafc',
        borderRadius: formStyles.borderRadius || '12px',
        buttonStyle: formStyles.buttonStyle || 'filled',
      });
      const isDark = formStyles.backgroundColor === '#1e1e2e';
      setAccentColor(getAccentColor(formStyles.primaryColor || '#3b82f6', isDark));
    }
  }, [form]);

  const applyTheme = (theme: typeof themePresets[0]) => {
    setStyles({
      ...styles,
      primaryColor: theme.primary,
      backgroundColor: theme.bg,
    });
    setAccentColor(theme.accent);
  };

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async () => {
      return api.patch(`/forms/${formId}?workspaceId=${workspaceId}`, {
        name,
        description: description || undefined,
        slug,
        fields,
        styles,
        successMessage,
        redirectUrl: redirectUrl || undefined,
        createContacts,
        autoTags: autoTags.length > 0 ? autoTags : undefined,
        isPublished,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['forms', workspaceId] });
      queryClient.invalidateQueries({ queryKey: ['form', formId, workspaceId] });
      toast({ title: 'Form updated', description: 'Your changes have been saved' });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error?.response?.data?.message || 'Failed to update form',
        variant: 'destructive',
      });
    },
  });

  const addField = () => {
    setFields([
      ...fields,
      { id: generateId(), type: 'text', label: 'New Field', placeholder: '', required: false },
    ]);
  };

  const updateField = (id: string, updates: Partial<FormField>) => {
    setFields(fields.map((f) => (f.id === id ? { ...f, ...updates } : f)));
  };

  const removeField = (id: string) => {
    if (fields.length > 1) {
      setFields(fields.filter((f) => f.id !== id));
    }
  };

  const addOption = (fieldId: string) => {
    const field = fields.find((f) => f.id === fieldId);
    if (field) {
      const options = field.options || [];
      updateField(fieldId, { options: [...options, `Option ${options.length + 1}`] });
    }
  };

  const updateOption = (fieldId: string, index: number, value: string) => {
    const field = fields.find((f) => f.id === fieldId);
    if (field && field.options) {
      const newOptions = [...field.options];
      newOptions[index] = value;
      updateField(fieldId, { options: newOptions });
    }
  };

  const removeOption = (fieldId: string, index: number) => {
    const field = fields.find((f) => f.id === fieldId);
    if (field && field.options && field.options.length > 1) {
      const newOptions = field.options.filter((_, i) => i !== index);
      updateField(fieldId, { options: newOptions });
    }
  };

  const addTag = () => {
    if (tagInput.trim() && !autoTags.includes(tagInput.trim())) {
      setAutoTags([...autoTags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setAutoTags(autoTags.filter((t) => t !== tag));
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast({ title: 'Error', description: 'Please enter a form name', variant: 'destructive' });
      return;
    }
    if (fields.length === 0) {
      toast({ title: 'Error', description: 'Please add at least one field', variant: 'destructive' });
      return;
    }
    updateMutation.mutate();
  };

  const isDark = styles.backgroundColor === '#1e1e2e';

  if (isLoading) {
    return (
      <>
        <Header title="Edit Form" description="Update your form" />
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Skeleton className="h-10 w-32 mb-6" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <Skeleton className="h-6 w-32" />
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-20 w-full" />
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Header title="Edit Form" description="Update your form" />

      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-6">
          <Button variant="ghost" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 mr-4">
              <Switch checked={isPublished} onCheckedChange={setIsPublished} />
              <Label className="text-sm">{isPublished ? 'Published' : 'Draft'}</Label>
            </div>
            <Button onClick={handleSave} disabled={updateMutation.isPending}>
              <Save className="h-4 w-4 mr-2" />
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form Builder */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Form Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="name">Form Name *</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contact Us"
                  />
                </div>
                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="A short description of this form"
                    rows={2}
                  />
                </div>
                <div>
                  <Label htmlFor="slug">URL Slug</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">/f/</span>
                    <Input
                      id="slug"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                      placeholder="contact-us"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Form Fields</CardTitle>
                  <Button size="sm" onClick={addField}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add Field
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {fields.map((field, index) => (
                  <div key={field.id} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                        <span className="text-sm font-medium">Field {index + 1}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeField(field.id)}
                        disabled={fields.length <= 1}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>Label</Label>
                        <Input
                          value={field.label}
                          onChange={(e) => updateField(field.id, { label: e.target.value })}
                          placeholder="Field label"
                        />
                      </div>
                      <div>
                        <Label>Type</Label>
                        <Select
                          value={field.type}
                          onValueChange={(value: FormField['type']) => {
                            const updates: Partial<FormField> = { type: value };
                            if (['select', 'radio', 'checkbox'].includes(value) && !field.options) {
                              updates.options = ['Option 1', 'Option 2'];
                            }
                            updateField(field.id, updates);
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {fieldTypes.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div>
                      <Label>Placeholder</Label>
                      <Input
                        value={field.placeholder || ''}
                        onChange={(e) => updateField(field.id, { placeholder: e.target.value })}
                        placeholder="Enter placeholder text"
                      />
                    </div>

                    {['select', 'radio'].includes(field.type) && (
                      <div>
                        <Label>Options</Label>
                        <div className="space-y-2 mt-1">
                          {(field.options || []).map((option, optIndex) => (
                            <div key={optIndex} className="flex items-center gap-2">
                              <Input
                                value={option}
                                onChange={(e) => updateOption(field.id, optIndex, e.target.value)}
                                placeholder={`Option ${optIndex + 1}`}
                              />
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => removeOption(field.id, optIndex)}
                                disabled={(field.options?.length || 0) <= 1}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                          <Button variant="outline" size="sm" onClick={() => addOption(field.id)}>
                            <Plus className="h-3 w-3 mr-1" />
                            Add Option
                          </Button>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <Switch
                        checked={field.required || false}
                        onCheckedChange={(checked) => updateField(field.id, { required: checked })}
                      />
                      <Label className="text-sm">Required</Label>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Success Message</Label>
                  <Textarea
                    value={successMessage}
                    onChange={(e) => setSuccessMessage(e.target.value)}
                    placeholder="Thank you for your submission!"
                    rows={2}
                  />
                </div>
                <div>
                  <Label>Redirect URL (optional)</Label>
                  <Input
                    value={redirectUrl}
                    onChange={(e) => setRedirectUrl(e.target.value)}
                    placeholder="https://example.com/thank-you"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Add to Contacts</Label>
                    <p className="text-xs text-muted-foreground">
                      Automatically create contacts from form submissions
                    </p>
                  </div>
                  <Switch
                    checked={createContacts}
                    onCheckedChange={setCreateContacts}
                  />
                </div>
                {createContacts && (
                  <div>
                    <Label>Auto-tag contacts</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <Input
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        placeholder="Enter tag"
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                      />
                      <Button variant="outline" onClick={addTag}>
                        Add
                      </Button>
                    </div>
                    {autoTags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {autoTags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="cursor-pointer" onClick={() => removeTag(tag)}>
                            {tag} ×
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Theme & Preview */}
          <div className="lg:sticky lg:top-4 h-fit space-y-4">
            {/* Theme Picker */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Palette className="h-4 w-4" />
                  Theme
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-2">
                  {themePresets.map((theme) => (
                    <button
                      key={theme.name}
                      onClick={() => applyTheme(theme)}
                      className="group relative"
                      title={theme.name}
                    >
                      <div
                        className="w-8 h-8 rounded-full border-2 transition-all hover:scale-110"
                        style={{
                          backgroundColor: theme.primary,
                          borderColor: styles.primaryColor === theme.primary ? theme.primary : 'transparent',
                          boxShadow: styles.primaryColor === theme.primary ? `0 0 0 2px ${theme.accent}` : 'none',
                        }}
                      />
                    </button>
                  ))}
                </div>
                <div className="mt-3 pt-3 border-t">
                  <Label className="text-xs text-muted-foreground">Custom Color</Label>
                  <div className="flex gap-2 mt-1">
                    <input
                      type="color"
                      value={styles.primaryColor}
                      onChange={(e) => setStyles({ ...styles, primaryColor: e.target.value })}
                      className="w-8 h-8 rounded cursor-pointer"
                    />
                    <Input
                      value={styles.primaryColor}
                      onChange={(e) => setStyles({ ...styles, primaryColor: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Preview */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Eye className="h-4 w-4" />
                  Preview
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div
                  className="rounded-b-lg p-6 transition-colors"
                  style={{ 
                    backgroundColor: styles.backgroundColor,
                    borderRadius: styles.borderRadius,
                  }}
                >
                  {/* Form Header */}
                  <div 
                    className="mb-6 pb-4 border-b"
                    style={{ borderColor: accentColor }}
                  >
                    <h2 
                      className="text-xl font-bold mb-1"
                      style={{ color: isDark ? '#fff' : '#1f2937' }}
                    >
                      {name || 'Form Title'}
                    </h2>
                    {description && (
                      <p 
                        className="text-sm"
                        style={{ color: isDark ? '#a1a1aa' : '#6b7280' }}
                      >
                        {description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-5">
                    {fields.map((field) => (
                      <div key={field.id}>
                        <Label 
                          className="mb-2 block font-medium"
                          style={{ color: isDark ? '#e4e4e7' : '#374151' }}
                        >
                          {field.label}
                          {field.required && (
                            <span style={{ color: styles.primaryColor }} className="ml-1">*</span>
                          )}
                        </Label>
                        {field.type === 'textarea' ? (
                          <textarea
                            placeholder={field.placeholder}
                            disabled
                            className="w-full px-4 py-3 border-2 transition-colors focus:outline-none"
                            style={{
                              backgroundColor: isDark ? '#313244' : '#fff',
                              borderColor: accentColor,
                              borderRadius: styles.borderRadius,
                              color: isDark ? '#fff' : '#1f2937',
                            }}
                            rows={3}
                          />
                        ) : field.type === 'select' ? (
                          <select
                            disabled
                            className="w-full px-4 py-3 border-2 transition-colors focus:outline-none"
                            style={{
                              backgroundColor: isDark ? '#313244' : '#fff',
                              borderColor: accentColor,
                              borderRadius: styles.borderRadius,
                              color: isDark ? '#fff' : '#1f2937',
                            }}
                          >
                            <option>{field.placeholder || 'Select...'}</option>
                            {(field.options || []).map((opt, i) => (
                              <option key={i}>{opt}</option>
                            ))}
                          </select>
                        ) : field.type === 'radio' ? (
                          <div className="space-y-2">
                            {(field.options || []).map((opt, i) => (
                              <label 
                                key={i} 
                                className="flex items-center gap-3 cursor-pointer"
                                style={{ color: isDark ? '#e4e4e7' : '#374151' }}
                              >
                                <input 
                                  type="radio" 
                                  disabled 
                                  className="w-4 h-4"
                                  style={{ accentColor: styles.primaryColor }}
                                />
                                <span className="text-sm">{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : field.type === 'checkbox' ? (
                          <label 
                            className="flex items-center gap-3 cursor-pointer"
                            style={{ color: isDark ? '#e4e4e7' : '#374151' }}
                          >
                            <input 
                              type="checkbox" 
                              disabled 
                              className="w-4 h-4 rounded"
                              style={{ accentColor: styles.primaryColor }}
                            />
                            <span className="text-sm">{field.label}</span>
                          </label>
                        ) : (
                          <input
                            type={field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : field.type}
                            placeholder={field.placeholder}
                            disabled
                            className="w-full px-4 py-3 border-2 transition-colors focus:outline-none"
                            style={{
                              backgroundColor: isDark ? '#313244' : '#fff',
                              borderColor: accentColor,
                              borderRadius: styles.borderRadius,
                              color: isDark ? '#fff' : '#1f2937',
                            }}
                          />
                        )}
                      </div>
                    ))}

                    <button
                      className="w-full py-3 px-6 font-semibold text-white transition-all mt-6"
                      style={{ 
                        backgroundColor: styles.primaryColor,
                        borderRadius: styles.borderRadius,
                        boxShadow: `0 4px 14px ${styles.primaryColor}40`,
                      }}
                      disabled
                    >
                      Submit
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
