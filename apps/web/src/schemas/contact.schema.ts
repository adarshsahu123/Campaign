import { z } from 'zod';

/**
 * Shared contact validation schema
 * Used by: add-contact-dialog, edit-contact-dialog, and contact import
 */
export const contactSchema = z.object({
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  company: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  tags: z.string().optional(),
  consentEmail: z.boolean(),
  consentSMS: z.boolean(),
  consentWA: z.boolean(),
}).refine((data) => data.email || data.phone, {
  message: 'Either email or phone is required',
  path: ['email'],
});

export type ContactFormData = z.infer<typeof contactSchema>;

