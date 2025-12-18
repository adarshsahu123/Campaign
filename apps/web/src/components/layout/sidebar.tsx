'use client';

'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Send,
  Workflow,
  Users,
  Inbox,
  FileInput,
  LayoutTemplate,
  BarChart3,
  Settings,
  ChevronDown,
  Sparkles,
  CreditCard,
  HelpCircle,
  LogOut,
  Mail,
  MessageSquare,
  MessageCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/auth-store';
import { useUsage } from '@/hooks/use-usage';

const navigation = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    href: '/dashboard',
  },
  {
    id: 'campaigns',
    label: 'Campaigns',
    icon: Send,
    href: '/campaigns',
    children: [
      { id: 'campaigns-email', label: 'Email', href: '/campaigns/email', icon: Mail },
      { id: 'campaigns-sms', label: 'SMS', href: '/campaigns/sms', icon: MessageSquare },
      { id: 'campaigns-whatsapp', label: 'WhatsApp', href: '/campaigns/whatsapp', icon: MessageCircle },
    ],
  },
  {
    id: 'automation',
    label: 'Automation',
    icon: Workflow,
    href: '/automation',
    badge: 'AI',
  },
    {
      id: 'contacts',
      label: 'Contacts',
      icon: Users,
      href: '/contacts',
      children: [
        { id: 'contacts-all', label: 'All Contacts', href: '/contacts' },
        { id: 'contacts-import', label: 'Import', href: '/contacts/import' },
      ],
    },
    {
      id: 'segments',
      label: 'Segments',
      icon: Users,
      href: '/segments',
    },
  {
    id: 'inbox',
    label: 'Inbox',
    icon: Inbox,
    href: '/inbox',
    badge: '3',
  },
  {
    id: 'forms',
    label: 'Forms',
    icon: FileInput,
    href: '/forms',
  },
  {
    id: 'templates',
    label: 'Templates',
    icon: LayoutTemplate,
    href: '/templates',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: BarChart3,
    href: '/analytics',
  },
];

const bottomNav = [
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    href: '/settings',
    children: [
      { id: 'settings-integrations', label: 'Integrations', href: '/settings/integrations', icon: MessageCircle },
      { id: 'settings-domains', label: 'Email Authentication', href: '/settings/domains', icon: Mail },
      { id: 'settings-billing', label: 'Billing & Plans', href: '/settings/billing', icon: CreditCard },
    ],
  },
  {
    id: 'help',
    label: 'Help & Support',
    icon: HelpCircle,
    href: '/help',
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, tenant, logout } = useAuthStore();
  const { usage, daysRemaining, isTrialActive } = useUsage();
  const [expandedItems, setExpandedItems] = React.useState<string[]>(['campaigns']);
  const [isMobileOpen, setIsMobileOpen] = React.useState(false);

  // Format number with commas
  const formatNumber = (num: number) => num.toLocaleString();

  // Check if on trial plan
  const isTrial = tenant?.plan === 'TRIAL' || isTrialActive;

  // Close mobile menu when route changes
  React.useEffect(() => {
    setIsMobileOpen(false);
    // Also update DOM classes directly for immediate feedback
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.querySelector('.sidebar-overlay');
    if (sidebar) {
      sidebar.classList.remove('open');
    }
    if (overlay) {
      overlay.classList.remove('open');
    }
  }, [pathname]);

  const toggleExpanded = (id: string) => {
    setExpandedItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const isActive = (href: string) => {
    return pathname === href || pathname.startsWith(href + '/');
  };

  const handleLinkClick = () => {
    // Close sidebar on mobile when link is clicked
    if (window.innerWidth < 1024) { // lg breakpoint
      setIsMobileOpen(false);
      const sidebar = document.querySelector('.sidebar');
      const overlay = document.querySelector('.sidebar-overlay');
      if (sidebar) {
        sidebar.classList.remove('open');
      }
      if (overlay) {
        overlay.classList.remove('open');
      }
    }
  };

  return (
    <>
      {/* Mobile Overlay */}
      <div
        className={cn('sidebar-overlay', isMobileOpen && 'open')}
        onClick={() => setIsMobileOpen(false)}
        aria-hidden="true"
      />
      
      <aside className={cn('sidebar', isMobileOpen && 'open')}>
      {/* Logo */}
      <div className="p-6 border-b border-border">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary via-purple-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-primary/25">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-bold tracking-tight">
              VIZIQO
            </h1>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest">
              Marketing Platform
            </p>
          </div>
        </Link>
      </div>

      {/* Trial Status Card */}
      {isTrial && (
        <div className="p-4">
          <div className="p-4 rounded-xl bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-red-500/10 border border-amber-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">Free Trial</span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-amber-500/50 text-amber-600 dark:text-amber-400">
                {daysRemaining !== null ? `${daysRemaining} days left` : 'Trial'}
              </Badge>
            </div>
            
            {/* Limits */}
            <div className="space-y-2 mt-3">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3 h-3 text-muted-foreground" />
                  <span className="text-muted-foreground">Email</span>
                </div>
                <span className="font-medium">
                  {formatNumber(usage?.metrics?.emailsSent ?? 0)}/{formatNumber(usage?.limits?.emailsPerMonth ?? 500)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="w-3 h-3 text-muted-foreground" />
                  <span className="text-muted-foreground">SMS</span>
                </div>
                <span className="font-medium">
                  {formatNumber(usage?.metrics?.smsSent ?? 0)}/{formatNumber(usage?.limits?.smsPerMonth ?? 50)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <MessageCircle className="w-3 h-3 text-muted-foreground" />
                  <span className="text-muted-foreground">WhatsApp</span>
                </div>
                <span className="font-medium">
                  {formatNumber(usage?.metrics?.whatsappSent ?? 0)}/{formatNumber(usage?.limits?.whatsappPerMonth ?? 25)}
                </span>
              </div>
            </div>
            
            {/* Upgrade CTA */}
            <Link
              href="/settings/billing"
              className="mt-4 w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-gradient-to-r from-primary to-purple-500 rounded-lg hover:opacity-90 transition-opacity"
            >
              <Sparkles className="w-3 h-3" />
              Upgrade Now
            </Link>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 hide-scrollbar">
        <ul className="space-y-1">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const expanded = expandedItems.includes(item.id);
            const hasChildren = item.children && item.children.length > 0;

            return (
              <li key={item.id}>
                <div className="flex items-center">
                  <Link
                    href={item.href}
                    className={cn(
                      'nav-item group flex-1',
                      active && 'active'
                    )}
                    onClick={handleLinkClick}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="flex-1">{item.label}</span>
                    {item.badge && (
                      <Badge
                        variant={item.badge === 'AI' ? 'default' : 'secondary'}
                        className={cn(
                          'text-[10px] px-1.5 py-0',
                          item.badge === 'AI' &&
                            'bg-gradient-to-r from-primary to-purple-500'
                        )}
                      >
                        {item.badge}
                      </Badge>
                    )}
                  </Link>
                  {hasChildren && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        toggleExpanded(item.id);
                      }}
                      className="p-1 hover:bg-muted rounded transition-colors"
                      aria-label={expanded ? 'Collapse' : 'Expand'}
                    >
                      <ChevronDown
                        className={cn(
                          'w-4 h-4 transition-transform duration-200',
                          expanded && 'rotate-180'
                        )}
                      />
                    </button>
                  )}
                </div>

                {/* Children */}
                {hasChildren && expanded && (
                  <motion.ul
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-1 ml-4 pl-4 border-l border-border space-y-1"
                  >
                    {item.children?.map((child) => {
                      const childActive = isActive(child.href);
                      const ChildIcon = 'icon' in child ? child.icon : undefined;

                      return (
                        <li key={child.id}>
                          <Link
                            href={child.href}
                            className={cn(
                              'nav-item text-sm',
                              childActive && 'active'
                            )}
                          >
                            {ChildIcon && <ChildIcon className="w-4 h-4" />}
                            <span>{child.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </motion.ul>
                )}
              </li>
            );
          })}
        </ul>

        {/* Bottom Navigation */}
        <div className="mt-6 pt-6 border-t border-border">
          <ul className="space-y-1">
            {bottomNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);

              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className={cn('nav-item', active && 'active')}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center gap-3 p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer group">
          <Avatar className="w-9 h-9">
            <AvatarFallback>
              {user?.firstName?.[0] || user?.email?.[0]?.toUpperCase() || 'U'}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {user?.firstName && user?.lastName
                ? `${user.firstName} ${user.lastName}`
                : user?.firstName || user?.email || 'User'}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {user?.email || 'user@example.com'}
            </p>
          </div>
          <button
            onClick={() => {
              logout();
              if (typeof window !== 'undefined') {
                window.location.href = '/login';
              }
            }}
            className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
    </>
  );
}

