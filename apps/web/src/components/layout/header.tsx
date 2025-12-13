'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Bell,
  Plus,
  ChevronDown,
  Mail,
  MessageSquare,
  MessageCircle,
  Workflow,
  Menu,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { WebSocketStatus } from '@/components/websocket-status';

interface HeaderProps {
  title: string;
  description?: string;
}

export function Header({ title, description }: HeaderProps) {
  const router = useRouter();
  const [showQuickActions, setShowQuickActions] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const toggleMobileMenu = () => {
    const newState = !isMobileMenuOpen;
    setIsMobileMenuOpen(newState);
    // Toggle sidebar - use state to control classes
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.querySelector('.sidebar-overlay');
    if (sidebar) {
      if (newState) {
        sidebar.classList.add('open');
      } else {
        sidebar.classList.remove('open');
      }
    }
    if (overlay) {
      if (newState) {
        overlay.classList.add('open');
      } else {
        overlay.classList.remove('open');
      }
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
      <div className="flex items-center justify-between h-16 px-4 sm:px-6">
        {/* Mobile Menu Button */}
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden mr-2"
          onClick={toggleMobileMenu}
          aria-label="Toggle menu"
        >
          <Menu className="w-5 h-5" />
        </Button>

        {/* Page Title */}
        <div className="flex-1 min-w-0">
          <h1 className="font-heading text-lg sm:text-xl font-bold truncate">{title}</h1>
          {description && (
            <p className="text-xs sm:text-sm text-muted-foreground truncate hidden sm:block">{description}</p>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Search */}
          <div className="hidden md:block w-48 lg:w-64">
            <Input
              placeholder="Search..."
              icon={<Search className="w-4 h-4" />}
              className="bg-muted border-0"
            />
          </div>

          {/* Quick Create */}
          <div className="relative">
            <Button
              variant="gradient"
              size="sm"
              className="gap-2"
              onClick={() => setShowQuickActions(!showQuickActions)}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Create</span>
              <ChevronDown className="w-3 h-3" />
            </Button>

            <AnimatePresence>
              {showQuickActions && (
                <>
                  {/* Backdrop to close on outside click */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowQuickActions(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 top-full mt-2 w-56 p-2 rounded-xl bg-card border border-border shadow-xl z-50"
                  >
                    <div className="space-y-1">
                      <QuickActionItem
                        icon={Mail}
                        label="Email Campaign"
                        color="email"
                        onClick={() => {
                          router.push('/campaigns/new?channel=EMAIL');
                          setShowQuickActions(false);
                        }}
                      />
                      <QuickActionItem
                        icon={MessageSquare}
                        label="SMS Campaign"
                        color="sms"
                        onClick={() => {
                          router.push('/campaigns/new?channel=SMS');
                          setShowQuickActions(false);
                        }}
                      />
                      <QuickActionItem
                        icon={MessageCircle}
                        label="WhatsApp Campaign"
                        color="whatsapp"
                        onClick={() => {
                          router.push('/campaigns/new?channel=WHATSAPP');
                          setShowQuickActions(false);
                        }}
                      />
                      <div className="my-2 border-t border-border" />
                      <QuickActionItem
                        icon={Workflow}
                        label="Automation"
                        color="primary"
                        onClick={() => {
                          router.push('/automation/new');
                          setShowQuickActions(false);
                        }}
                      />
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>

          {/* WebSocket Status (dev mode or when disconnected) */}
          <WebSocketStatus />

          {/* Notifications */}
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-destructive rounded-full" />
          </Button>

          {/* Workspace Selector */}
          <Button variant="ghost" className="gap-2 hidden lg:flex">
            <Avatar className="w-6 h-6">
              <AvatarImage src="/avatars/workspace.jpg" />
              <AvatarFallback className="text-xs">WS</AvatarFallback>
            </Avatar>
            <span className="text-sm">My Workspace</span>
            <ChevronDown className="w-3 h-3" />
          </Button>
        </div>
      </div>
    </header>
  );
}

function QuickActionItem({
  icon: Icon,
  label,
  color,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  color: string;
  onClick?: () => void;
}) {
  const colorClasses: Record<string, { bg: string; text: string }> = {
    email: { bg: 'bg-blue-500/10', text: 'text-blue-500' },
    sms: { bg: 'bg-green-500/10', text: 'text-green-500' },
    whatsapp: { bg: 'bg-emerald-500/10', text: 'text-emerald-500' },
    primary: { bg: 'bg-primary/10', text: 'text-primary' },
  };

  const colors = colorClasses[color] || colorClasses.primary;

  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted transition-colors text-left"
    >
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colors.bg}`}>
        <Icon className={`w-4 h-4 ${colors.text}`} />
      </div>
      <span className="text-sm">{label}</span>
    </button>
  );
}

