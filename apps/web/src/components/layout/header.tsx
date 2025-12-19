'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  Check,
  Building2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { WebSocketStatus } from '@/components/websocket-status';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useAuthStore } from '@/stores/auth-store';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

interface HeaderProps {
  title: string;
  description?: string;
}

export function Header({ title, description }: HeaderProps) {
  const router = useRouter();
  const { workspace, setAuth } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showQuickActions, setShowQuickActions] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const [showWorkspaceMenu, setShowWorkspaceMenu] = React.useState(false);
  const [showCreateWorkspaceDialog, setShowCreateWorkspaceDialog] = React.useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = React.useState('');
  const [newCompanyName, setNewCompanyName] = React.useState('');

  // Fetch all workspaces (primary + guest)
  const { data: workspaces, isLoading: isLoadingWorkspaces } = useQuery({
    queryKey: ['user-workspaces'],
    queryFn: async () => {
      const response = await api.get<Array<{
        id: string;
        name: string;
        slug: string;
        isDefault: boolean;
        isPrimary: boolean;
        isCurrent: boolean;
        isGuest: boolean;
        isCrossTenant: boolean;
        role: string;
        tenant: {
          id: string;
          name: string;
        };
        memberCount: number;
      }>>('/workspaces/list');
      return response;
    },
  });

  // Switch workspace mutation
  const switchWorkspaceMutation = useMutation({
    mutationFn: async (workspaceId: string) => {
      return api.post<{
        success: boolean;
        workspace: { id: string; name: string; slug: string };
        tenant: { id: string; name: string; plan: string; trialEndAt?: string };
      }>('/workspaces/switch', { workspaceId });
    },
    onSuccess: async (data) => {
      // Get current tokens
      const accessToken = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
      const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('refreshToken') : null;
      
      if (accessToken && refreshToken) {
        // Get current user from store
        const currentUser = useAuthStore.getState().user;
        if (currentUser) {
          setAuth({
            user: currentUser,
            tenant: data.tenant,
            workspace: data.workspace,
            tokens: {
              accessToken,
              refreshToken,
            },
          });
        }
      }

      // Invalidate all queries
      queryClient.invalidateQueries();
      
      toast({
        title: 'Workspace switched',
        description: `You're now in ${data.workspace.name}`,
      });

      // Refresh the page to load new workspace data
      router.refresh();
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to switch workspace',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

  // Create workspace mutation
  const createWorkspaceMutation = useMutation({
    mutationFn: async (data: { name: string; companyName?: string }) => {
      return api.post<{
        success: boolean;
        workspace: { id: string; name: string; slug: string };
        tenant: { id: string; name: string; plan?: string; trialEndAt?: string | null };
      }>('/workspaces/create', data);
    },
    onSuccess: async (data) => {
      // Get current tokens
      const accessToken = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
      const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('refreshToken') : null;
      
      if (accessToken && refreshToken) {
        // Get current user from store
        const currentUser = useAuthStore.getState().user;
        if (currentUser) {
          setAuth({
            user: currentUser,
            tenant: {
              id: data.tenant.id,
              name: data.tenant.name,
              plan: data.tenant.plan || 'TRIAL',
              trialEndAt: data.tenant.trialEndAt || undefined,
            },
            workspace: data.workspace,
            tokens: {
              accessToken,
              refreshToken,
            },
          });
        }
      }

      // Invalidate all queries
      queryClient.invalidateQueries();
      
      toast({
        title: 'Workspace created!',
        description: `Your new workspace "${data.workspace.name}" is ready`,
      });

      setShowCreateWorkspaceDialog(false);
      setNewWorkspaceName('');
      setNewCompanyName('');

      // Refresh the page to load new workspace data
      router.refresh();
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to create workspace',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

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

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Notifications */}
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-destructive rounded-full" />
          </Button>

          {/* Workspace Selector */}
          <DropdownMenu open={showWorkspaceMenu} onOpenChange={setShowWorkspaceMenu}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 hidden lg:flex">
                <Avatar className="w-6 h-6">
                  <AvatarFallback className="text-xs">
                    {workspace?.name?.substring(0, 2).toUpperCase() || 'WS'}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm max-w-[120px] truncate">
                  {workspace?.name || 'Workspace'}
                </span>
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Switch Workspace</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {isLoadingWorkspaces ? (
                <DropdownMenuItem disabled>Loading...</DropdownMenuItem>
              ) : workspaces && workspaces.length > 0 ? (
                <>
                  {workspaces
                    .filter((ws) => ws.isPrimary)
                    .map((ws) => (
                      <DropdownMenuItem
                        key={ws.id}
                        onClick={() => {
                          if (!ws.isCurrent) {
                            switchWorkspaceMutation.mutate(ws.id);
                          }
                          setShowWorkspaceMenu(false);
                        }}
                        className="flex items-center justify-between cursor-pointer"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="truncate">{ws.name}</div>
                            <div className="text-xs text-muted-foreground truncate">{ws.tenant.name}</div>
                          </div>
                        </div>
                        {ws.isCurrent && (
                          <Check className="w-4 h-4 text-primary flex-shrink-0" />
                        )}
                      </DropdownMenuItem>
                    ))}
                  {workspaces.filter((ws) => ws.isGuest).length > 0 && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>Guest Workspaces</DropdownMenuLabel>
                      {workspaces
                        .filter((ws) => ws.isGuest)
                        .map((ws) => (
                          <DropdownMenuItem
                            key={ws.id}
                            onClick={() => {
                              if (!ws.isCurrent) {
                                switchWorkspaceMutation.mutate(ws.id);
                              }
                              setShowWorkspaceMenu(false);
                            }}
                            className="flex items-center justify-between cursor-pointer"
                          >
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <div className="truncate">{ws.name}</div>
                                <div className="text-xs text-muted-foreground truncate">
                                  {ws.tenant.name}
                                  {ws.isCrossTenant && ' • Guest'}
                                </div>
                              </div>
                            </div>
                            {ws.isCurrent && (
                              <Check className="w-4 h-4 text-primary flex-shrink-0" />
                            )}
                          </DropdownMenuItem>
                        ))}
                    </>
                  )}
                </>
              ) : (
                <DropdownMenuItem disabled>No workspaces found</DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setShowCreateWorkspaceDialog(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create New Workspace
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Create Workspace Dialog */}
          <Dialog open={showCreateWorkspaceDialog} onOpenChange={setShowCreateWorkspaceDialog}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Your Own Workspace</DialogTitle>
                <DialogDescription>
                  Create a new workspace to manage your own business. You'll be the owner of this workspace.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="workspace-name">Workspace Name *</Label>
                  <Input
                    id="workspace-name"
                    placeholder="My Workspace"
                    value={newWorkspaceName}
                    onChange={(e) => setNewWorkspaceName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company-name">Company Name (Optional)</Label>
                  <Input
                    id="company-name"
                    placeholder="My Company"
                    value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowCreateWorkspaceDialog(false);
                    setNewWorkspaceName('');
                    setNewCompanyName('');
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    if (!newWorkspaceName.trim()) {
                      toast({
                        title: 'Workspace name required',
                        description: 'Please enter a workspace name',
                        variant: 'destructive',
                      });
                      return;
                    }
                    createWorkspaceMutation.mutate({
                      name: newWorkspaceName.trim(),
                      companyName: newCompanyName.trim() || undefined,
                    });
                  }}
                  disabled={createWorkspaceMutation.isPending}
                >
                  {createWorkspaceMutation.isPending ? 'Creating...' : 'Create Workspace'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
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

