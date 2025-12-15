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
  const { user, logout } = useAuthStore();
  const [expandedItems, setExpandedItems] = React.useState<string[]>(['campaigns']);
  const [isMobileOpen, setIsMobileOpen] = React.useState(false);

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

      {/* Credits Widget */}
      <div className="p-4">
        <div className="p-4 rounded-xl bg-gradient-to-br from-primary/10 via-purple-500/10 to-cyan-500/10 border border-primary/20">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-muted-foreground">Credits Balance</span>
            <CreditCard className="w-4 h-4 text-primary" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold">2,450</span>
            <span className="text-xs text-muted-foreground">credits</span>
          </div>
          <div className="mt-3 h-1.5 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary to-purple-500 rounded-full"
              style={{ width: '65%' }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground mt-2">
            Trial ends in 7 days
          </p>
        </div>
      </div>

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

