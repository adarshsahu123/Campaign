'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/auth-store';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';

function AcceptInvitationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, hasHydrated, setAuth } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [inviteToken, setInviteToken] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get('invite') || searchParams.get('inviteToken');
    console.log('[AcceptInvitation] useEffect - token from URL:', token?.substring(0, 10) + '...', 'isAuthenticated:', isAuthenticated, 'hasHydrated:', hasHydrated);
    setInviteToken(token);
    
    // Redirect to login if not authenticated
    if (hasHydrated && !isAuthenticated) {
      console.log('[AcceptInvitation] Not authenticated, redirecting to login');
      router.push(`/login?invite=${encodeURIComponent(token || '')}`);
    }
  }, [searchParams, isAuthenticated, hasHydrated, router]);

  const acceptMutation = useMutation({
    mutationFn: async (token: string) => {
      console.log('[AcceptInvitation] Calling API with token:', token?.substring(0, 10) + '...');
      try {
        const response = await api.post<{
          success: boolean;
          message: string;
          workspace: {
            id: string;
            name: string;
          };
          tenant: {
            id: string;
            name: string;
            plan: string;
            trialEndAt?: string;
          };
          isGuest: boolean;
          isCrossTenant: boolean;
          invitationWorkspaceId: string;
        }>('/workspaces/invitations/accept', { token });
        console.log('[AcceptInvitation] API response:', response);
        return response;
      } catch (error: any) {
        console.error('[AcceptInvitation] API error:', error);
        console.error('[AcceptInvitation] Error response:', error.response?.data);
        throw error;
      }
    },
    onSuccess: async (data) => {
      console.log('[AcceptInvitation] Success callback, data:', data);
      
      // User keeps their primary tenant/workspace, but is now a guest member
      // We don't change the auth store - user stays in their primary workspace
      // They can switch to the guest workspace using the workspace switcher
      
      toast({
        title: 'Invitation accepted!',
        description: data.isCrossTenant 
          ? `You've been added as a guest to ${data.workspace.name} (${data.tenant.name})`
          : `You've been added to ${data.workspace.name}`,
      });
      
      // Invalidate all workspace-related queries to refresh data
      // Specifically invalidate the workspace-members query for the invited workspace
      // This ensures the team page for that workspace refreshes and shows the invitation as accepted
      console.log('[AcceptInvitation] Invalidating queries for workspace:', data.invitationWorkspaceId);
      await queryClient.invalidateQueries({ queryKey: ['workspace-members', data.invitationWorkspaceId] });
      await queryClient.invalidateQueries({ queryKey: ['workspace-members'] }); // Also invalidate all workspace-members queries
      await queryClient.invalidateQueries({ queryKey: ['workspace'] });
      await queryClient.invalidateQueries({ queryKey: ['user-workspaces'] });
      
      // Small delay to ensure backend has processed everything
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Redirect to dashboard (user stays in their primary workspace)
      router.push('/dashboard');
    },
    onError: (error: any) => {
      console.error('[AcceptInvitation] Error in mutation:', error);
      const errorData = error.response?.data;
      const errorMessage = errorData?.message || error.message || 'An error occurred';
      console.error('[AcceptInvitation] Error message:', errorMessage);
      
      toast({
        title: 'Failed to accept invitation',
        description: errorMessage,
        variant: 'destructive',
      });
    },
  });

  const handleAccept = () => {
    console.log('[AcceptInvitation] handleAccept called - inviteToken:', inviteToken?.substring(0, 10) + '...', 'isAuthenticated:', isAuthenticated);
    
    if (!inviteToken) {
      console.error('[AcceptInvitation] No token found!');
      toast({
        title: 'No invitation token',
        description: 'Please check the invitation link',
        variant: 'destructive',
      });
      return;
    }
    
    if (!isAuthenticated) {
      console.error('[AcceptInvitation] User not authenticated!');
      toast({
        title: 'Not authenticated',
        description: 'Please log in first',
        variant: 'destructive',
      });
      return;
    }
    
    console.log('[AcceptInvitation] Accept button clicked, calling mutation with token:', inviteToken?.substring(0, 10) + '...');
    acceptMutation.mutate(inviteToken);
  };

  if (!hasHydrated) {
    return <div>Loading...</div>;
  }

  if (!isAuthenticated) {
    return null; // Will redirect
  }

  if (!inviteToken) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-destructive" />
              Invalid Invitation
            </CardTitle>
            <CardDescription>
              No invitation token found in the URL
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push('/dashboard')} className="w-full">
              Go to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  console.log('[AcceptInvitation] Render - inviteToken:', !!inviteToken, 'isAuthenticated:', isAuthenticated, 'isPending:', acceptMutation.isPending, 'isError:', acceptMutation.isError, 'isSuccess:', acceptMutation.isSuccess);

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-5 h-5 text-primary" />
            <CardTitle>Accept Workspace Invitation</CardTitle>
          </div>
          <CardDescription>
            You've been invited to join a workspace. Click below to accept.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Debug info in development */}
          {process.env.NODE_ENV === 'development' && (
            <div className="p-2 bg-muted rounded text-xs">
              <p>Token: {inviteToken ? inviteToken.substring(0, 20) + '...' : 'None'}</p>
              <p>Authenticated: {isAuthenticated ? 'Yes' : 'No'}</p>
              <p>Mutation State: {acceptMutation.isPending ? 'Pending' : acceptMutation.isError ? 'Error' : acceptMutation.isSuccess ? 'Success' : 'Idle'}</p>
            </div>
          )}
          {acceptMutation.isError && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
              <p className="text-sm text-destructive font-medium">Error accepting invitation</p>
              <p className="text-xs text-destructive/80 mt-1">
                {acceptMutation.error?.response?.data?.message || acceptMutation.error?.message || 'An error occurred'}
              </p>
            </div>
          )}
          {acceptMutation.isSuccess ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto" />
              <p className="text-sm text-muted-foreground">
                Invitation accepted successfully!
              </p>
              <Button onClick={() => router.push('/dashboard')} className="w-full">
                Go to Dashboard
              </Button>
            </div>
          ) : (
            <Button
              onClick={(e) => {
                console.log('[AcceptInvitation] Button onClick event fired', e);
                handleAccept();
              }}
              disabled={acceptMutation.isPending || !inviteToken || !isAuthenticated}
              className="w-full"
              size="lg"
            >
              {acceptMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Accepting...
                </>
              ) : (
                'Accept Invitation'
              )}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AcceptInvitationPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AcceptInvitationContent />
    </Suspense>
  );
}

