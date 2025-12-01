'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Mail, Phone, User, Building, MapPin, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';

const contactSchema = z.object({
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  company: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  tags: z.string().optional(),
  consentEmail: z.boolean().default(false),
  consentSMS: z.boolean().default(false),
  consentWA: z.boolean().default(false),
}).refine((data) => data.email || data.phone, {
  message: 'Either email or phone is required',
  path: ['email'],
});

type ContactForm = z.infer<typeof contactSchema>;

interface AddContactDialogProps {
  open: boolean;
  onClose: () => void;
}

export function AddContactDialog({ open, onClose }: AddContactDialogProps) {
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      consentEmail: false,
      consentSMS: false,
      consentWA: false,
    },
  });

  const tagsInput = watch('tags');

  const createMutation = useMutation({
    mutationFn: async (data: ContactForm) => {
      const tags = data.tags
        ? data.tags.split(',').map((t) => t.trim()).filter(Boolean)
        : [];
      
      return api.post(`/contacts?workspaceId=${workspace?.id}`, {
        ...data,
        tags,
        email: data.email || undefined,
        phone: data.phone || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      queryClient.invalidateQueries({ queryKey: ['contacts-stats'] });
      queryClient.invalidateQueries({ queryKey: ['contacts-tags'] });
      toast({
        title: 'Contact created',
        description: 'Contact has been added successfully',
      });
      reset();
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to create contact',
        description: error.message || 'Please check your input',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: ContactForm) => {
    createMutation.mutate(data);
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-background/80 backdrop-blur-sm"
        />

        {/* Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-2xl bg-card rounded-2xl border border-border shadow-xl max-h-[90vh] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="p-6 border-b border-border flex items-center justify-between">
            <h2 className="text-2xl font-heading font-bold">Add New Contact</h2>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-6">
            <div className="space-y-6">
              {/* Name */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    First name
                  </label>
                  <Input
                    placeholder="John"
                    icon={<User className="w-4 h-4" />}
                    {...register('firstName')}
                    error={errors.firstName?.message}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Last name
                  </label>
                  <Input
                    placeholder="Doe"
                    icon={<User className="w-4 h-4" />}
                    {...register('lastName')}
                    error={errors.lastName?.message}
                  />
                </div>
              </div>

              {/* Email & Phone */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Email <span className="text-muted-foreground">(optional)</span>
                  </label>
                  <Input
                    type="email"
                    placeholder="john@example.com"
                    icon={<Mail className="w-4 h-4" />}
                    {...register('email')}
                    error={errors.email?.message}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">
                    Phone <span className="text-muted-foreground">(optional)</span>
                  </label>
                  <Input
                    type="tel"
                    placeholder="+91 98765 43210"
                    icon={<Phone className="w-4 h-4" />}
                    {...register('phone')}
                    error={errors.phone?.message}
                  />
                </div>
              </div>

              {/* Company */}
              <div>
                <label className="text-sm font-medium mb-2 block">
                  Company
                </label>
                <Input
                  placeholder="Acme Inc"
                  icon={<Building className="w-4 h-4" />}
                  {...register('company')}
                  error={errors.company?.message}
                />
              </div>

              {/* Location */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">City</label>
                  <Input
                    placeholder="Mumbai"
                    icon={<MapPin className="w-4 h-4" />}
                    {...register('city')}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">State</label>
                  <Input
                    placeholder="Maharashtra"
                    icon={<MapPin className="w-4 h-4" />}
                    {...register('state')}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-2 block">Country</label>
                  <Input
                    placeholder="India"
                    icon={<MapPin className="w-4 h-4" />}
                    {...register('country')}
                  />
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="text-sm font-medium mb-2 block">
                  Tags <span className="text-muted-foreground">(comma-separated)</span>
                </label>
                <Input
                  placeholder="customer, vip, newsletter"
                  icon={<Tag className="w-4 h-4" />}
                  {...register('tags')}
                  error={errors.tags?.message}
                />
              </div>

              {/* Consent */}
              <div>
                <label className="text-sm font-medium mb-3 block">
                  Consent
                </label>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      {...register('consentEmail')}
                      className="rounded"
                    />
                    <span className="text-sm">Email marketing consent</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      {...register('consentSMS')}
                      className="rounded"
                    />
                    <span className="text-sm">SMS marketing consent</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      {...register('consentWA')}
                      className="rounded"
                    />
                    <span className="text-sm">WhatsApp marketing consent</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 mt-6 pt-6 border-t border-border">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="gradient" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create Contact'}
              </Button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

