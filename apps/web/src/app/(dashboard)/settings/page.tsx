'use client';

import { useRouter } from 'next/navigation';
import { Mail, User, Bell, Key, CreditCard, Users, Shield, Palette, Plug } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const settingsCategories = [
  {
    id: 'integrations',
    title: 'Integrations',
    description: 'Connect WhatsApp and other provider credentials for your workspace',
    icon: Plug,
    href: '/settings/integrations',
  },
  {
    id: 'email-auth',
    title: 'Email Authentication',
    description: 'Configure SPF, DKIM, and DMARC for better deliverability',
    icon: Mail,
    href: '/settings/domains',
    badge: 'Critical',
    badgeVariant: 'destructive' as const,
  },
  {
    id: 'profile',
    title: 'Profile Settings',
    description: 'Manage your account information and preferences',
    icon: User,
    href: '/settings/profile',
    available: false,
  },
  {
    id: 'notifications',
    title: 'Notifications',
    description: 'Configure email and in-app notification preferences',
    icon: Bell,
    href: '/settings/notifications',
    available: false,
  },
  {
    id: 'api-keys',
    title: 'API Keys',
    description: 'Generate and manage API keys for integrations',
    icon: Key,
    href: '/settings/api-keys',
    available: false,
  },
  {
    id: 'billing',
    title: 'Billing & Plans',
    description: 'Manage your subscription, payment methods, and invoices',
    icon: CreditCard,
    href: '/settings/billing',
  },
  {
    id: 'team',
    title: 'Team Members',
    description: 'Invite and manage team members and their permissions',
    icon: Users,
    href: '/settings/team',
  },
  {
    id: 'security',
    title: 'Security',
    description: 'Two-factor authentication, password, and security settings',
    icon: Shield,
    href: '/settings/security',
    available: false,
  },
  {
    id: 'appearance',
    title: 'Appearance',
    description: 'Customize the look and feel of your workspace',
    icon: Palette,
    href: '/settings/appearance',
    available: false,
  },
];

export default function SettingsPage() {
  const router = useRouter();

  const handleNavigate = (href: string, available: boolean = true) => {
    if (available) {
      router.push(href);
    }
  };

  return (
    <div className="container mx-auto py-8 px-4 max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Settings</h1>
        <p className="text-muted-foreground">
          Manage your workspace settings and preferences
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {settingsCategories.map((category) => (
          <Card
            key={category.id}
            className={`cursor-pointer transition-all hover:shadow-md ${
              category.available === false ? 'opacity-60' : 'hover:border-primary'
            }`}
            onClick={() => handleNavigate(category.href, category.available !== false)}
          >
            <CardHeader>
              <div className="flex items-start justify-between mb-2">
                <div className={`p-3 rounded-lg ${
                  category.available === false 
                    ? 'bg-gray-100 dark:bg-gray-800' 
                    : 'bg-primary/10'
                }`}>
                  <category.icon className={`h-6 w-6 ${
                    category.available === false 
                      ? 'text-gray-400' 
                      : 'text-primary'
                  }`} />
                </div>
                {category.badge && (
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                    category.badgeVariant === 'destructive'
                      ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'
                      : 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300'
                  }`}>
                    {category.badge}
                  </span>
                )}
              </div>
              <CardTitle className="text-lg">{category.title}</CardTitle>
              <CardDescription className="text-sm">{category.description}</CardDescription>
            </CardHeader>
            <CardContent>
              {category.available === false ? (
                <p className="text-xs text-muted-foreground italic">Coming soon</p>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNavigate(category.href);
                  }}
                >
                  Configure →
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="mt-12">
        <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Need Help?</CardTitle>
              <CardDescription>
                Check out our documentation or contact support
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  Documentation
                </Button>
                <Button variant="outline" size="sm">
                  Contact Support
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Workspace Info</CardTitle>
              <CardDescription>
                View workspace usage and limits
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Plan:</span>
                  <span className="font-medium">Free Trial</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Emails sent:</span>
                  <span className="font-medium">0 / 1,000</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Contacts:</span>
                  <span className="font-medium">0 / 10,000</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

