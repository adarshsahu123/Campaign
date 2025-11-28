'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Bell,
  Plus,
  ChevronDown,
  Mail,
  MessageSquare,
  MessageCircle,
  Workflow,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

interface HeaderProps {
  title: string;
  description?: string;
}

export function Header({ title, description }: HeaderProps) {
  const [showQuickActions, setShowQuickActions] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
      <div className="flex items-center justify-between h-16 px-6">
        {/* Page Title */}
        <div>
          <h1 className="font-heading text-xl font-bold">{title}</h1>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="hidden md:block w-64">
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

            {showQuickActions && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="absolute right-0 top-full mt-2 w-56 p-2 rounded-xl bg-card border border-border shadow-xl"
              >
                <div className="space-y-1">
                  <QuickActionItem
                    icon={Mail}
                    label="Email Campaign"
                    color="email"
                  />
                  <QuickActionItem
                    icon={MessageSquare}
                    label="SMS Campaign"
                    color="sms"
                  />
                  <QuickActionItem
                    icon={MessageCircle}
                    label="WhatsApp Campaign"
                    color="whatsapp"
                  />
                  <div className="my-2 border-t border-border" />
                  <QuickActionItem
                    icon={Workflow}
                    label="Automation"
                    color="primary"
                  />
                </div>
              </motion.div>
            )}
          </div>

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
}: {
  icon: React.ElementType;
  label: string;
  color: string;
}) {
  return (
    <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted transition-colors text-left">
      <div
        className={`w-8 h-8 rounded-lg flex items-center justify-center bg-${color}/10`}
      >
        <Icon className={`w-4 h-4 text-${color}`} />
      </div>
      <span className="text-sm">{label}</span>
    </button>
  );
}

