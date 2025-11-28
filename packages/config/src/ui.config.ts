// ===========================================
// UI & Theme Configuration
// Design system tokens and settings
// ===========================================

import type { ThemeConfig } from './types';

// Default dark theme - Modern, premium feel
export const darkTheme: ThemeConfig = {
  name: 'Viziqo Dark',
  mode: 'dark',
  colors: {
    primary: '#6366F1', // Indigo
    secondary: '#8B5CF6', // Purple
    accent: '#22D3EE', // Cyan
    background: '#09090B', // Near black
    foreground: '#FAFAFA',
    muted: '#27272A',
    border: '#3F3F46',
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
  },
  fonts: {
    heading: 'Cal Sans, Plus Jakarta Sans, system-ui',
    body: 'Plus Jakarta Sans, system-ui',
    mono: 'JetBrains Mono, monospace',
  },
  radius: '0.75rem',
};

// Light theme option
export const lightTheme: ThemeConfig = {
  name: 'Viziqo Light',
  mode: 'light',
  colors: {
    primary: '#4F46E5', // Indigo
    secondary: '#7C3AED', // Purple
    accent: '#0891B2', // Cyan
    background: '#FFFFFF',
    foreground: '#18181B',
    muted: '#F4F4F5',
    border: '#E4E4E7',
    success: '#059669',
    warning: '#D97706',
    error: '#DC2626',
  },
  fonts: {
    heading: 'Cal Sans, Plus Jakarta Sans, system-ui',
    body: 'Plus Jakarta Sans, system-ui',
    mono: 'JetBrains Mono, monospace',
  },
  radius: '0.75rem',
};

// Navigation structure
export const navigationConfig = {
  main: [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'LayoutDashboard',
      href: '/dashboard',
    },
    {
      id: 'campaigns',
      label: 'Campaigns',
      icon: 'Send',
      href: '/campaigns',
      children: [
        { id: 'campaigns-all', label: 'All Campaigns', href: '/campaigns' },
        { id: 'campaigns-email', label: 'Email', href: '/campaigns/email' },
        { id: 'campaigns-sms', label: 'SMS', href: '/campaigns/sms' },
        { id: 'campaigns-whatsapp', label: 'WhatsApp', href: '/campaigns/whatsapp' },
      ],
    },
    {
      id: 'automation',
      label: 'Automation',
      icon: 'Workflow',
      href: '/automation',
    },
    {
      id: 'contacts',
      label: 'Contacts',
      icon: 'Users',
      href: '/contacts',
      children: [
        { id: 'contacts-all', label: 'All Contacts', href: '/contacts' },
        { id: 'contacts-segments', label: 'Segments', href: '/contacts/segments' },
        { id: 'contacts-import', label: 'Import', href: '/contacts/import' },
      ],
    },
    {
      id: 'inbox',
      label: 'Inbox',
      icon: 'Inbox',
      href: '/inbox',
      badge: 'unreadCount',
    },
    {
      id: 'forms',
      label: 'Forms',
      icon: 'FileInput',
      href: '/forms',
    },
    {
      id: 'templates',
      label: 'Templates',
      icon: 'LayoutTemplate',
      href: '/templates',
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: 'BarChart3',
      href: '/analytics',
    },
  ],
  settings: [
    {
      id: 'settings',
      label: 'Settings',
      icon: 'Settings',
      href: '/settings',
      children: [
        { id: 'settings-workspace', label: 'Workspace', href: '/settings/workspace' },
        { id: 'settings-channels', label: 'Channels', href: '/settings/channels' },
        { id: 'settings-team', label: 'Team', href: '/settings/team' },
        { id: 'settings-billing', label: 'Billing', href: '/settings/billing' },
        { id: 'settings-integrations', label: 'Integrations', href: '/settings/integrations' },
        { id: 'settings-api', label: 'API Keys', href: '/settings/api' },
      ],
    },
  ],
};

// Animation presets
export const animationConfig = {
  pageTransition: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -20 },
    transition: { duration: 0.3, ease: 'easeInOut' },
  },
  fadeIn: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: 0.2 },
  },
  slideIn: {
    initial: { opacity: 0, x: -20 },
    animate: { opacity: 1, x: 0 },
    transition: { duration: 0.3 },
  },
  scaleIn: {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1 },
    transition: { duration: 0.2 },
  },
  stagger: {
    container: {
      animate: { transition: { staggerChildren: 0.05 } },
    },
    item: {
      initial: { opacity: 0, y: 10 },
      animate: { opacity: 1, y: 0 },
    },
  },
};

// Dashboard widget configurations
export const dashboardWidgets = [
  { id: 'credits', label: 'Credits Balance', size: 'small' },
  { id: 'campaigns-sent', label: 'Campaigns Sent', size: 'small' },
  { id: 'delivery-rate', label: 'Delivery Rate', size: 'small' },
  { id: 'contacts-total', label: 'Total Contacts', size: 'small' },
  { id: 'recent-campaigns', label: 'Recent Campaigns', size: 'large' },
  { id: 'channel-performance', label: 'Channel Performance', size: 'medium' },
  { id: 'engagement-chart', label: 'Engagement Trend', size: 'large' },
  { id: 'quick-actions', label: 'Quick Actions', size: 'medium' },
];

export type NavigationConfig = typeof navigationConfig;
export type AnimationConfig = typeof animationConfig;

