'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { api } from '@/lib/api-client';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Mail, UserPlus, MoreVertical, Crown, Shield, User, Trash2, Edit2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type UserRole = 'OWNER' | 'ADMIN' | 'MEMBER';

interface WorkspaceMember {
  id: string;
  userId: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  avatar?: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  isPrimary?: boolean;
  isGuest?: boolean;
  isCrossTenant?: boolean;
}

interface WorkspaceInvitation {
  id: string;
  email: string;
  role: UserRole;
  isAccepted: boolean;
  isExpired: boolean;
  tokenExpiry: string;
  invitedBy: string;
  createdAt: string;
}

interface WorkspaceMembersResponse {
  members: WorkspaceMember[];
  invitations: WorkspaceInvitation[];
}

const roleLabels: Record<UserRole, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  MEMBER: 'Member',
};

const roleIcons: Record<UserRole, typeof Crown> = {
  OWNER: Crown,
  ADMIN: Shield,
  MEMBER: User,
};

const roleColors: Record<UserRole, string> = {
  OWNER: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
  ADMIN: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  MEMBER: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

export default function TeamPage() {
  const { workspace, user } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('MEMBER');

  // Fetch workspace members
  const { data, isLoading } = useQuery<WorkspaceMembersResponse>({
    queryKey: ['workspace-members', workspace?.id],
    queryFn: async () => {
      return api.get<WorkspaceMembersResponse>(
        `/workspaces/${workspace?.id}/members`
      );
    },
    enabled: !!workspace?.id,
  });

  // Invite member mutation
  const inviteMutation = useMutation({
    mutationFn: async (data: { email: string; role: UserRole }) => {
      return api.post(`/workspaces/${workspace?.id}/members`, data);
    },
    onSuccess: () => {
      toast({
        title: 'Invitation sent',
        description: `An invitation email has been sent to ${inviteEmail}`,
      });
      setIsInviteDialogOpen(false);
      setInviteEmail('');
      setInviteRole('MEMBER');
      queryClient.invalidateQueries({ queryKey: ['workspace-members', workspace?.id] });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to send invitation',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

  // Remove member mutation
  const removeMemberMutation = useMutation({
    mutationFn: async (memberId: string) => {
      return api.delete(`/workspaces/${workspace?.id}/members/${memberId}`);
    },
    onSuccess: () => {
      toast({
        title: 'Member removed',
        description: 'The member has been removed from the workspace',
      });
      queryClient.invalidateQueries({ queryKey: ['workspace-members', workspace?.id] });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to remove member',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

  // Update member role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: UserRole }) => {
      return api.put(`/workspaces/${workspace?.id}/members/${memberId}`, { role });
    },
    onSuccess: () => {
      toast({
        title: 'Role updated',
        description: 'The member role has been updated',
      });
      queryClient.invalidateQueries({ queryKey: ['workspace-members', workspace?.id] });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to update role',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

  // Resend invitation mutation
  const resendInvitationMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      return api.post(`/workspaces/${workspace?.id}/invitations/${invitationId}/resend`);
    },
    onSuccess: () => {
      toast({
        title: 'Invitation resent',
        description: 'The invitation email has been sent again',
      });
      queryClient.invalidateQueries({ queryKey: ['workspace-members', workspace?.id] });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to resend invitation',
        description: error?.response?.data?.message || 'An error occurred',
        variant: 'destructive',
      });
    },
  });

  const handleInvite = () => {
    if (!inviteEmail.trim()) {
      toast({
        title: 'Email required',
        description: 'Please enter an email address',
        variant: 'destructive',
      });
      return;
    }

    inviteMutation.mutate({
      email: inviteEmail.trim(),
      role: inviteRole,
    });
  };

  const handleRemoveMember = (memberId: string, memberEmail: string) => {
    if (window.confirm(`Are you sure you want to remove ${memberEmail} from this workspace?`)) {
      removeMemberMutation.mutate(memberId);
    }
  };

  const handleUpdateRole = (memberId: string, newRole: UserRole) => {
    updateRoleMutation.mutate({ memberId, role: newRole });
  };

  const isOwner = user?.role === 'OWNER';
  const isAdmin = user?.role === 'ADMIN' || isOwner;
  const canManage = isAdmin;

  const members = data?.members || [];
  // Filter to only show pending (non-accepted) invitations
  const invitations = (data?.invitations || []).filter((inv) => !inv.isAccepted);

  return (
    <div className="min-h-screen bg-background">
      <Header title="Team Members" />
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">Team Members</h1>
            <p className="text-muted-foreground">
              Invite and manage team members and their permissions
            </p>
          </div>
          {canManage && (
            <Button onClick={() => setIsInviteDialogOpen(true)}>
              <UserPlus className="w-4 h-4 mr-2" />
              Invite Member
            </Button>
          )}
        </div>

        {/* Active Members */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Active Members</CardTitle>
            <CardDescription>
              {members.length} {members.length === 1 ? 'member' : 'members'} in this workspace
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading members...</div>
            ) : members.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No members yet. Invite someone to get started!
              </div>
            ) : (
              <div className="space-y-6">
                {/* Primary Members */}
                {members.filter((m) => m.isPrimary !== false).length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3 text-muted-foreground">Primary Members</h3>
                    <div className="space-y-4">
                      {members.filter((m) => m.isPrimary !== false).map((member) => {
                  const RoleIcon = roleIcons[member.role];
                  const isCurrentUser = member.id === user?.id;
                  
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <Avatar>
                          <AvatarImage src={member.avatar || undefined} />
                          <AvatarFallback>
                            {member.firstName?.[0] || member.email[0].toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium">
                              {member.firstName && member.lastName
                                ? `${member.firstName} ${member.lastName}`
                                : member.firstName || member.email}
                            </p>
                            {isCurrentUser && (
                              <Badge variant="outline" className="text-xs">You</Badge>
                            )}
                            {member.isGuest && (
                              <Badge variant="outline" className="text-xs">
                                {member.isCrossTenant ? 'Guest (External)' : 'Guest'}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{member.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge className={roleColors[member.role]}>
                          <RoleIcon className="w-3 h-3 mr-1" />
                          {roleLabels[member.role]}
                        </Badge>
                        {canManage && !isCurrentUser && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              {member.role !== 'OWNER' && (
                                <>
                                  {member.role !== 'ADMIN' && (
                                    <DropdownMenuItem
                                      onClick={() => handleUpdateRole(member.id, 'ADMIN')}
                                    >
                                      <Shield className="w-4 h-4 mr-2" />
                                      Make Admin
                                    </DropdownMenuItem>
                                  )}
                                  {member.role !== 'MEMBER' && (
                                    <DropdownMenuItem
                                      onClick={() => handleUpdateRole(member.id, 'MEMBER')}
                                    >
                                      <User className="w-4 h-4 mr-2" />
                                      Make Member
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => handleRemoveMember(member.id, member.email)}
                                    className="text-destructive"
                                  >
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Remove Member
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </div>
                  );
                      })}
                    </div>
                  </div>
                )}

                {/* Guest Members */}
                {members.filter((m) => m.isGuest === true).length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3 text-muted-foreground">Guest Members</h3>
                    <div className="space-y-4">
                      {members.filter((m) => m.isGuest === true).map((member) => {
                        const RoleIcon = roleIcons[member.role];
                        const isCurrentUser = member.id === user?.id;
                        
                        return (
                          <div
                            key={member.id}
                            className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                          >
                            <div className="flex items-center gap-4">
                              <Avatar>
                                <AvatarImage src={member.avatar || undefined} />
                                <AvatarFallback>
                                  {member.firstName?.[0] || member.email[0].toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-medium">
                                    {member.firstName && member.lastName
                                      ? `${member.firstName} ${member.lastName}`
                                      : member.firstName || member.email}
                                  </p>
                                  {isCurrentUser && (
                                    <Badge variant="outline" className="text-xs">You</Badge>
                                  )}
                                  <Badge variant="outline" className="text-xs">
                                    {member.isCrossTenant ? 'Guest (External)' : 'Guest'}
                                  </Badge>
                                </div>
                                <p className="text-sm text-muted-foreground">{member.email}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <Badge className={roleColors[member.role]}>
                                <RoleIcon className="w-3 h-3 mr-1" />
                                {roleLabels[member.role]}
                              </Badge>
                              {canManage && !isCurrentUser && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon">
                                      <MoreVertical className="w-4 h-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {member.role !== 'OWNER' && (
                                      <>
                                        {member.role !== 'ADMIN' && (
                                          <DropdownMenuItem
                                            onClick={() => handleUpdateRole(member.id, 'ADMIN')}
                                          >
                                            <Shield className="w-4 h-4 mr-2" />
                                            Make Admin
                                          </DropdownMenuItem>
                                        )}
                                        {member.role !== 'MEMBER' && (
                                          <DropdownMenuItem
                                            onClick={() => handleUpdateRole(member.id, 'MEMBER')}
                                          >
                                            <User className="w-4 h-4 mr-2" />
                                            Make Member
                                          </DropdownMenuItem>
                                        )}
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          onClick={() => handleRemoveMember(member.id, member.email)}
                                          className="text-destructive"
                                        >
                                          <Trash2 className="w-4 h-4 mr-2" />
                                          Remove Guest
                                        </DropdownMenuItem>
                                      </>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Invitations */}
        {invitations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Pending Invitations</CardTitle>
              <CardDescription>
                {invitations.length} pending {invitations.length === 1 ? 'invitation' : 'invitations'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {invitations.map((invitation) => {
                  const RoleIcon = roleIcons[invitation.role];
                  const isExpired = new Date(invitation.tokenExpiry) < new Date();
                  
                  return (
                    <div
                      key={invitation.id}
                      className="flex items-center justify-between p-4 border rounded-lg bg-muted/50"
                    >
                      <div className="flex items-center gap-4">
                        <div className="p-2 rounded-full bg-muted">
                          <Mail className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium">{invitation.email}</p>
                            {isExpired && (
                              <Badge variant="destructive" className="text-xs">Expired</Badge>
                            )}
                            {invitation.isAccepted && (
                              <Badge variant="default" className="text-xs">Accepted</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Invited {new Date(invitation.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge className={roleColors[invitation.role]}>
                          <RoleIcon className="w-3 h-3 mr-1" />
                          {roleLabels[invitation.role]}
                        </Badge>
                        {!invitation.isAccepted && canManage && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => resendInvitationMutation.mutate(invitation.id)}
                            disabled={resendInvitationMutation.isPending}
                          >
                            <Mail className="w-4 h-4 mr-2" />
                            Resend
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Invite Dialog */}
        <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite Team Member</DialogTitle>
              <DialogDescription>
                Send an invitation email to add a new member to your workspace
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="colleague@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleInvite();
                    }
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Select value={inviteRole} onValueChange={(value) => setInviteRole(value as UserRole)}>
                  <SelectTrigger id="role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MEMBER">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        <span>Member - Can view and manage campaigns</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="ADMIN">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4" />
                        <span>Admin - Can manage team and settings</span>
                      </div>
                    </SelectItem>
                    {isOwner && (
                      <SelectItem value="OWNER" disabled>
                        <div className="flex items-center gap-2">
                          <Crown className="w-4 h-4" />
                          <span>Owner - Full access (only one owner)</span>
                        </div>
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {inviteRole === 'MEMBER' && 'Can view and manage campaigns, contacts, and messages'}
                  {inviteRole === 'ADMIN' && 'Can manage team members, settings, and all workspace features'}
                  {inviteRole === 'OWNER' && 'Full access to all features and billing'}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsInviteDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleInvite} disabled={inviteMutation.isPending}>
                {inviteMutation.isPending ? 'Sending...' : 'Send Invitation'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

