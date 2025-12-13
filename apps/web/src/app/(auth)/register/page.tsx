'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Lock, User, Building, Phone, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/use-auth';
import { useAuthStore } from '@/stores/auth-store';

const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(
      /((?=.*\d)|(?=.*\W+))(?![.\n])(?=.*[A-Z])(?=.*[a-z]).*$/,
      'Password must contain uppercase, lowercase, and number/special character'
    ),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().optional(),
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^\+?[1-9]\d{9,14}$/, 'Please enter a valid phone number'),
  companyName: z.string().optional(),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { isAuthenticated, hasHydrated } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const { register: registerUser, isLoading } = useAuth();

  // Redirect if already authenticated
  useEffect(() => {
    if (hasHydrated && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, hasHydrated, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = (data: RegisterForm) => {
    registerUser(data);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-heading font-bold mb-2">
          Create your account
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          Start your 14-day free trial. No credit card required.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 sm:space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="firstName" className="text-sm font-medium mb-2 block">
              First name
            </label>
            <Input
              id="firstName"
              placeholder="John"
              icon={<User className="w-4 h-4" />}
              {...register('firstName')}
              error={errors.firstName?.message}
            />
          </div>

          <div>
            <label htmlFor="lastName" className="text-sm font-medium mb-2 block">
              Last name
            </label>
            <Input
              id="lastName"
              placeholder="Doe"
              icon={<User className="w-4 h-4" />}
              {...register('lastName')}
              error={errors.lastName?.message}
            />
          </div>
        </div>

        <div>
          <label htmlFor="email" className="text-sm font-medium mb-2 block">
            Email address
          </label>
          <Input
            id="email"
            type="email"
            placeholder="you@example.com"
            icon={<Mail className="w-4 h-4" />}
            {...register('email')}
            error={errors.email?.message}
          />
        </div>

        <div>
          <label htmlFor="phone" className="text-sm font-medium mb-2 block">
            Phone number <span className="text-destructive">*</span>
          </label>
          <Input
            id="phone"
            type="tel"
            placeholder="+91 98765 43210"
            icon={<Phone className="w-4 h-4" />}
            {...register('phone')}
            error={errors.phone?.message}
            required
          />
        </div>

        <div>
          <label htmlFor="companyName" className="text-sm font-medium mb-2 block">
            Company name (optional)
          </label>
          <Input
            id="companyName"
            placeholder="Acme Inc"
            icon={<Building className="w-4 h-4" />}
            {...register('companyName')}
            error={errors.companyName?.message}
          />
        </div>

        <div>
          <label htmlFor="password" className="text-sm font-medium mb-2 block">
            Password
          </label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Create a strong password"
              icon={<Lock className="w-4 h-4" />}
              {...register('password')}
              error={errors.password?.message}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Must contain uppercase, lowercase, and number/special character
          </p>
        </div>

        <div className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            required
            className="mt-1 rounded"
          />
          <span className="text-muted-foreground">
            I agree to the{' '}
            <Link href="/terms" className="text-primary hover:underline">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="text-primary hover:underline">
              Privacy Policy
            </Link>
          </span>
        </div>

        <Button
          type="submit"
          variant="gradient"
          size="lg"
          className="w-full"
          disabled={isLoading}
        >
          {isLoading ? (
            'Creating account...'
          ) : (
            <>
              Start free trial
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </form>

      <div className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/login" className="text-primary font-medium hover:underline">
          Sign in
        </Link>
      </div>
    </div>
  );
}

