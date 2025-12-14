'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { motion } from 'framer-motion';
import {
  MessageCircle,
  Search,
  Send,
  Phone,
  Mail,
  Clock,
  Check,
  CheckCheck,
  MoreVertical,
  Archive,
  Trash2,
  MessageSquare,
  PhoneCall,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { useWebSocket } from '@/hooks/use-websocket';
import { formatTime } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { X, User, Building, MapPin, Tag, CheckCircle2, XCircle, AlertCircle, Image as ImageIcon, FileText, Video, Download } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmailComposer } from '@/components/inbox/email-composer';
import type { Contact } from '@/types/api';

interface Conversation {
  id: string;
  contact: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    email: string | null;
  };
  channel: string;
  status: string;
  assignedTo?: string | null;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  unreadCount: number;
  campaign?: {
    id: string;
    name: string;
    subject?: string | null;
    channel: string;
    content?: any;
    sentAt?: string | null;
  } | null;
  campaignMessage?: {
    id: string;
    status: string;
    sentAt?: string | null;
    deliveredAt?: string | null;
  } | null;
  totalCampaignMessages?: number;
  allCampaignMessages?: Array<{
    id: string;
    sentAt?: string | null;
    campaign?: {
      id: string;
      name: string;
      subject?: string | null;
      sentAt?: string | null;
    } | null;
  }>;
  inboxMessages: Array<{
    id: string;
    direction: string;
    content: string;
    createdAt: string;
    mediaUrl?: string | null;
  }>;
}

interface ConversationsResponse {
  data: Conversation[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

function InboxPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { workspace, user } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isConnected } = useWebSocket();

  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(
    searchParams.get('id') || null
  );
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [replyText, setReplyText] = useState('');
  const [selectedChannel, setSelectedChannel] = useState<'WHATSAPP' | 'SMS' | 'EMAIL'>('WHATSAPP');
  const [selectedMedia, setSelectedMedia] = useState<string | null>(null);
  const [showContactSidebar, setShowContactSidebar] = useState(true);
  const [replyChannel, setReplyChannel] = useState<'WHATSAPP' | 'SMS' | 'EMAIL' | null>(null); // Channel for reply input

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch conversations
  const { data: conversationsData, isLoading } = useQuery<ConversationsResponse>({
    queryKey: ['conversations', workspace?.id, page, debouncedSearch, selectedChannel],
    queryFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        page: page.toString(),
        limit: '25',
        channel: selectedChannel,
        ...(debouncedSearch && { search: debouncedSearch }),
      });
      return api.get<ConversationsResponse>(`/conversations?${params}`);
    },
    enabled: !!workspace?.id,
    // Only poll if WebSocket is disconnected (fallback)
    refetchInterval: isConnected ? false : 30000,
  });

  // Fetch selected conversation details
  const { data: conversationDetails, isLoading: isLoadingConversation, error: conversationError } = useQuery<Conversation | null>({
    queryKey: ['conversation', selectedConversationId, workspace?.id],
    queryFn: async () => {
      if (!selectedConversationId || !workspace?.id) return null;
      console.log('Fetching conversation:', selectedConversationId);
      const response = await api.get<Conversation>(`/conversations/${selectedConversationId}?workspaceId=${workspace?.id}`);
      console.log('Conversation API response:', response);
      return response;
    },
    enabled: !!selectedConversationId && !!workspace?.id,
    // Only poll if WebSocket is disconnected (fallback)
    refetchInterval: isConnected ? false : 30000,
  });
  
  // Debug logging
  useEffect(() => {
    console.log('=== Conversation Selection Debug ===');
    console.log('Selected conversation ID:', selectedConversationId);
    console.log('Conversation details from API:', conversationDetails);
    console.log('Is loading conversation:', isLoadingConversation);
    console.log('Conversation error:', conversationError);
    console.log('Workspace ID:', workspace?.id);
  }, [selectedConversationId, conversationDetails, isLoadingConversation, conversationError, workspace?.id]);

  // Send reply mutation (via conversation's channel)
  const replyMutation = useMutation({
    mutationFn: async ({ content, attachmentIds }: { content: string; attachmentIds?: string[] }) => {
      return api.post(
        `/conversations/${selectedConversationId}/reply?workspaceId=${workspace?.id}`,
        { content, attachmentIds }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['conversation', selectedConversationId] });
      setReplyText('');
      setReplyChannel(null);
      toast({
        title: 'Message sent',
        description: 'Your reply has been sent successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to send',
        description: error.message || 'Could not send message',
        variant: 'destructive',
      });
    },
  });

  // Send message via any channel mutation
  const sendMessageViaChannelMutation = useMutation({
    mutationFn: async ({ channel, content }: { channel: 'WHATSAPP' | 'SMS' | 'EMAIL'; content: string }) => {
      return api.post(
        `/conversations/${selectedConversationId}/send-message?workspaceId=${workspace?.id}`,
        { channel, content }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['conversation', selectedConversationId] });
      setReplyText('');
      setReplyChannel(null);
      toast({
        title: 'Message sent',
        description: 'Your message has been sent successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to send',
        description: error.message || 'Could not send message',
        variant: 'destructive',
      });
    },
  });

  const handleReply = async (content: string, attachmentIds: string[] = []) => {
    if (!content.trim() && attachmentIds.length === 0 || !selectedConversationId) return;
    
    // If replyChannel is set, use sendMessageViaChannel, otherwise use normal reply
    if (replyChannel && replyChannel !== selectedConversation?.channel) {
      sendMessageViaChannelMutation.mutate({ channel: replyChannel, content });
    } else {
      replyMutation.mutate({ content, attachmentIds });
    }
  };

  const handleQuickAction = (channel: 'WHATSAPP' | 'SMS' | 'EMAIL') => {
    setReplyChannel(channel);
    // Focus on reply input (will be handled by UI)
  };

  // Assign conversation mutation
  // Fetch workspace members for assignment dropdown
  const { data: workspaceMembers } = useQuery<Array<{ id: string; userId: string; email: string; firstName?: string; lastName?: string; avatar?: string }>>({
    queryKey: ['workspace-members', workspace?.id],
    queryFn: async () => {
      if (!workspace?.id) return [];
      const response = await api.get(`/workspaces/${workspace.id}/members`);
      // API might return array directly or wrapped in data
      if (Array.isArray(response)) return response;
      if (response && typeof response === 'object' && 'data' in response) {
        return (response as { data: Array<{ id: string; userId: string; email: string; firstName?: string; lastName?: string; avatar?: string }> }).data || [];
      }
      return [];
    },
    enabled: !!workspace?.id,
  });

  const assignMutation = useMutation({
    mutationFn: async (assignedTo: string | null) => {
      // Convert "me" to actual user ID, "unassigned" to null
      const userId = assignedTo === 'unassigned' ? null : (assignedTo === 'me' ? user?.id || null : assignedTo);
      return api.put(
        `/conversations/${selectedConversationId}/assign?workspaceId=${workspace?.id}`,
        { assignedTo: userId }
      );
    },
    onSuccess: (_, assignedTo) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['conversation', selectedConversationId] });
      toast({
        title: 'Conversation assigned',
        description: assignedTo === 'unassigned' ? 'Conversation unassigned' : 'Conversation assigned successfully',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Failed to assign',
        description: error.message || 'Could not assign conversation',
        variant: 'destructive',
      });
    },
  });

  const conversations = conversationsData?.data || [];
  // API returns the conversation object directly, not wrapped in data
  const selectedConversation = conversationDetails || null;

  // Fetch contact details for selected conversation
  const contactId = selectedConversation?.contact?.id;
  const { data: contactDetails } = useQuery<Contact | null>({
    queryKey: ['contact', contactId, workspace?.id],
    queryFn: async () => {
      if (!contactId || !workspace?.id) return null;
      const response = await api.get<Contact | { data: Contact }>(`/contacts/${contactId}?workspaceId=${workspace.id}`);
      // Handle both direct Contact and wrapped { data: Contact } responses
      if (response && typeof response === 'object' && 'data' in response) {
        return (response as { data: Contact }).data || null;
      }
      return (response as Contact) || null;
    },
    enabled: !!contactId && !!workspace?.id,
  });

  return (
    <div className="min-h-screen bg-background">
      <Header title="Inbox" />
      <div className="container mx-auto px-4 py-8">
        <Tabs value={selectedChannel} onValueChange={(value) => setSelectedChannel(value as 'WHATSAPP' | 'SMS' | 'EMAIL')} className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-3 mb-6">
            <TabsTrigger value="WHATSAPP" className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </TabsTrigger>
            <TabsTrigger value="SMS" className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />
              SMS
            </TabsTrigger>
            <TabsTrigger value="EMAIL" className="flex items-center gap-2">
              <Mail className="w-4 h-4" />
              Email
            </TabsTrigger>
          </TabsList>

          <TabsContent value={selectedChannel} className="mt-0">
            <div className={`grid gap-6 h-[calc(100vh-200px)] ${showContactSidebar ? 'grid-cols-12' : 'grid-cols-12'}`}>
              {/* Conversations List */}
          <Card className={`${showContactSidebar ? 'col-span-3' : 'col-span-4'} flex flex-col overflow-hidden`}>
            <CardHeader className="flex-shrink-0 border-b">
              <div className="flex items-center gap-2">
                <Input
                  placeholder="Search conversations..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="flex-1"
                />
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-0 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent hover:scrollbar-thumb-muted-foreground/30">
              {isLoading ? (
                <div className="text-center py-12">
                  <div className="w-8 h-8 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin mb-4" />
                  <p className="text-muted-foreground">Loading conversations...</p>
                </div>
              ) : conversations.length === 0 ? (
                <div className="text-center py-12">
                  {selectedChannel === 'WHATSAPP' && <MessageCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />}
                  {selectedChannel === 'SMS' && <MessageSquare className="w-12 h-12 mx-auto text-muted-foreground mb-4" />}
                  {selectedChannel === 'EMAIL' && <Mail className="w-12 h-12 mx-auto text-muted-foreground mb-4" />}
                  <h3 className="text-lg font-semibold mb-2">No {selectedChannel} conversations yet</h3>
                  <p className="text-muted-foreground">
                    {selectedChannel === 'WHATSAPP' && 'WhatsApp messages from customers will appear here'}
                    {selectedChannel === 'SMS' && 'SMS messages from customers will appear here'}
                    {selectedChannel === 'EMAIL' && 'Email replies from customers will appear here'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {conversations.map((conversation) => (
                    <div
                      key={conversation.id}
                      className={`p-4 cursor-pointer hover:bg-muted/50 active:bg-muted transition-colors ${
                        selectedConversationId === conversation.id ? 'bg-muted' : ''
                      }`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        console.log('Conversation clicked:', conversation.id);
                        const newId = conversation.id;
                        setSelectedConversationId(newId);
                        // Update URL without navigation
                        const params = new URLSearchParams(searchParams.toString());
                        params.set('id', newId);
                        router.replace(`/inbox?${params.toString()}`, { scroll: false });
                        console.log('State updated to:', newId);
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center flex-shrink-0">
                          {conversation.contact.firstName || conversation.contact.lastName ? (
                            <span className="text-base font-semibold text-primary">
                              {(conversation.contact.firstName?.[0] || '').toUpperCase()}
                              {(conversation.contact.lastName?.[0] || '').toUpperCase()}
                            </span>
                          ) : (
                            <MessageCircle className="w-6 h-6 text-primary" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-0.5">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <h3 className="font-semibold text-base truncate">
                                {conversation.contact.firstName || conversation.contact.lastName
                                  ? `${conversation.contact.firstName || ''} ${conversation.contact.lastName || ''}`.trim()
                                  : conversation.contact.phone || conversation.contact.email || 'Unknown'}
                              </h3>
                              {conversation.assignedTo && (
                                <Badge variant="outline" className="text-xs px-1.5 py-0 flex-shrink-0">
                                  {conversation.assignedTo === user?.id ? 'Assigned to me' : 'Assigned'}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 ml-2 flex-shrink-0">
                              {conversation.lastMessageAt && (
                                <span className="text-xs text-muted-foreground whitespace-nowrap">
                                  {formatTime(conversation.lastMessageAt)}
                                </span>
                              )}
                              {conversation.unreadCount > 0 && (
                                <span className="w-5 h-5 rounded-full bg-primary flex items-center justify-center text-xs font-semibold text-primary-foreground min-w-[20px]">
                                  {conversation.unreadCount > 9 ? '9+' : conversation.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-sm text-muted-foreground truncate">
                            {conversation.lastMessagePreview || 'No messages'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Conversation View */}
          <Card className={`${showContactSidebar ? 'col-span-5' : 'col-span-8'} flex flex-col overflow-hidden`}>
            {selectedConversation ? (
              <>
                <CardHeader className="flex-shrink-0 border-b">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <CardTitle>
                          {selectedConversation.contact.firstName || selectedConversation.contact.lastName
                            ? `${selectedConversation.contact.firstName || ''} ${selectedConversation.contact.lastName || ''}`.trim()
                            : selectedConversation.contact.phone || selectedConversation.contact.email || 'Unknown'}
                        </CardTitle>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setShowContactSidebar(!showContactSidebar)}
                          title={showContactSidebar ? 'Hide contact info' : 'Show contact info'}
                        >
                          <User className="w-4 h-4" />
                        </Button>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1 flex items-center gap-4">
                        {selectedConversation.contact.phone && (
                          <span 
                            className="flex items-center gap-1 cursor-pointer hover:text-primary transition-colors"
                            onClick={async (e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              try {
                                await navigator.clipboard.writeText(selectedConversation.contact.phone || '');
                                toast({
                                  title: 'Phone number copied',
                                  description: `${selectedConversation.contact.phone} copied to clipboard`,
                                });
                              } catch (error) {
                                toast({
                                  title: 'Failed to copy',
                                  description: 'Could not copy phone number to clipboard',
                                  variant: 'destructive',
                                });
                              }
                            }}
                          >
                            <Phone className="w-3 h-3" />
                            {selectedConversation.contact.phone}
                          </span>
                        )}
                        {selectedConversation.contact.email && (
                          <span 
                            className="flex items-center gap-1 cursor-pointer hover:text-primary transition-colors"
                            onClick={async (e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              try {
                                await navigator.clipboard.writeText(selectedConversation.contact.email || '');
                                toast({
                                  title: 'Email copied',
                                  description: `${selectedConversation.contact.email} copied to clipboard`,
                                });
                              } catch (error) {
                                toast({
                                  title: 'Failed to copy',
                                  description: 'Could not copy email to clipboard',
                                  variant: 'destructive',
                                });
                              }
                            }}
                          >
                            <Mail className="w-3 h-3" />
                            {selectedConversation.contact.email}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {/* Quick Action Buttons */}
                      <div className="flex items-center gap-1 border-r pr-2 mr-2">
                        {selectedConversation.contact.phone && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                window.location.href = `tel:${selectedConversation.contact.phone}`;
                              }}
                              title="Call"
                            >
                              <PhoneCall className="w-4 h-4 text-green-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleQuickAction('WHATSAPP')}
                              title="Send WhatsApp"
                              disabled={!selectedConversation.contact.phone}
                            >
                              <MessageCircle className="w-4 h-4 text-green-500" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleQuickAction('SMS')}
                              title="Send SMS"
                              disabled={!selectedConversation.contact.phone}
                            >
                              <MessageSquare className="w-4 h-4 text-blue-500" />
                            </Button>
                          </>
                        )}
                        {selectedConversation.contact.email && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleQuickAction('EMAIL')}
                            title="Send Email"
                            disabled={!selectedConversation.contact.email}
                          >
                            <Mail className="w-4 h-4 text-purple-500" />
                          </Button>
                        )}
                      </div>
                      <Select
                        value={selectedConversation.assignedTo === user?.id ? 'me' : (selectedConversation.assignedTo || 'unassigned')}
                        onValueChange={(value) => {
                          assignMutation.mutate(value);
                        }}
                        disabled={assignMutation.isPending}
                      >
                        <SelectTrigger className="w-[180px]">
                          <SelectValue placeholder="Assign to..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">Unassigned</SelectItem>
                          <SelectItem value="me">Assign to me</SelectItem>
                          {workspaceMembers?.map((member: any) => (
                            <SelectItem key={member.id} value={member.userId}>
                              <div className="flex items-center gap-2">
                                <Avatar className="w-4 h-4">
                                  <AvatarImage src={member.avatar || undefined} />
                                  <AvatarFallback className="text-xs">
                                    {member.firstName?.[0] || member.email[0].toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <span>
                                  {member.firstName && member.lastName
                                    ? `${member.firstName} ${member.lastName}`
                                    : member.firstName || member.email}
                                </span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent hover:scrollbar-thumb-muted-foreground/30">
                  <div className="space-y-4">
                    {/* Show campaign context if available */}
                    {selectedConversation.campaign && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mb-6 p-4 rounded-lg border border-primary/20 bg-primary/5"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-semibold text-primary">Campaign Message</span>
                              {selectedConversation.campaignMessage?.sentAt && (
                                <span className="text-xs text-muted-foreground">
                                  {formatTime(selectedConversation.campaignMessage.sentAt)}
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-medium mb-1">{selectedConversation.campaign.name}</p>
                            {selectedConversation.campaign.subject && (
                              <p className="text-xs text-muted-foreground mb-2">{selectedConversation.campaign.subject}</p>
                            )}
                            {selectedConversation.campaignMessage && (
                              <div className="text-sm text-muted-foreground">
                                <p>Status: {selectedConversation.campaignMessage.status}</p>
                                {selectedConversation.campaignMessage.deliveredAt && (
                                  <p className="text-xs">Delivered: {formatTime(selectedConversation.campaignMessage.deliveredAt)}</p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Show total campaign messages count */}
                    {selectedConversation.totalCampaignMessages !== undefined && selectedConversation.totalCampaignMessages > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mb-4 p-3 rounded-lg border bg-muted/50"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">
                              Total Campaign Messages Sent: <span className="text-primary">{selectedConversation.totalCampaignMessages}</span>
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {selectedConversation.totalCampaignMessages === 1 
                                ? '1 campaign message sent to this contact'
                                : `${selectedConversation.totalCampaignMessages} campaign messages sent to this contact`
                              }
                            </p>
                          </div>
                        </div>
                        {selectedConversation.allCampaignMessages && selectedConversation.allCampaignMessages.length > 0 && (
                          <div className="mt-3 pt-3 border-t">
                            <p className="text-xs font-semibold mb-2 text-muted-foreground">Recent Campaigns:</p>
                            <div className="space-y-1">
                              {selectedConversation.allCampaignMessages.slice(0, 5).map((msg: any) => (
                                <div key={msg.id} className="flex items-center justify-between text-xs">
                                  <span className="text-muted-foreground">
                                    {msg.campaign?.name || 'Unknown Campaign'}
                                  </span>
                                  {msg.sentAt && (
                                    <span className="text-muted-foreground">
                                      {formatTime(msg.sentAt)}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </motion.div>
                    )}
                    
                    {/* Show campaign message if available */}
                    {selectedConversation.campaignMessage && selectedConversation.campaign && (
                      <motion.div
                        key={`campaign-${selectedConversation.campaignMessage.id}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex justify-end"
                      >
                        <div className="max-w-[70%] rounded-lg p-3 bg-primary/80 text-primary-foreground border-2 border-primary/50">
                          <div className="flex items-center gap-1 mb-1">
                            <span className="text-xs font-semibold opacity-90">Campaign Message</span>
                            <Badge variant="secondary" className="text-xs px-1.5 py-0">
                              {selectedConversation.campaign.name}
                            </Badge>
                          </div>
                          <p className="text-sm">
                            {(() => {
                              // Extract message content from campaign
                              const campaignContent = selectedConversation.campaign.content;
                              if (typeof campaignContent === 'string') {
                                return campaignContent;
                              } else if (campaignContent?.bodyText) {
                                return campaignContent.bodyText;
                              } else if (campaignContent?.text) {
                                return campaignContent.text;
                              } else if (campaignContent?.body) {
                                return campaignContent.body;
                              } else if (selectedConversation.campaign.subject) {
                                return selectedConversation.campaign.subject;
                              }
                              return 'Campaign message';
                            })()}
                          </p>
                          <div className="flex items-center gap-1 mt-1 text-xs opacity-70">
                            {selectedConversation.campaignMessage.sentAt && (
                              <span>{formatTime(selectedConversation.campaignMessage.sentAt)}</span>
                            )}
                            <CheckCheck className="w-3 h-3" />
                            {selectedConversation.campaignMessage.deliveredAt && (
                              <span className="ml-1">• Delivered</span>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                    
                    {selectedConversation.inboxMessages?.map((message: any) => (
                      <motion.div
                        key={message.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex ${message.direction === 'OUTBOUND' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[70%] rounded-lg p-3 ${
                            message.direction === 'OUTBOUND'
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted'
                          }`}
                        >
                          <p className="text-sm">{message.content}</p>
                          {message.mediaUrl && (
                            <div className="mt-2">
                              {message.mediaUrl.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                                <img
                                  src={message.mediaUrl}
                                  alt="Media"
                                  className="rounded max-w-full cursor-pointer hover:opacity-90 transition-opacity"
                                  onClick={() => setSelectedMedia(message.mediaUrl)}
                                />
                              ) : message.mediaUrl.match(/\.(mp4|webm|ogg)$/i) ? (
                                <video
                                  src={message.mediaUrl}
                                  controls
                                  className="rounded max-w-full"
                                />
                              ) : (
                                <a
                                  href={message.mediaUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-2 p-2 rounded bg-muted hover:bg-muted/80 transition-colors"
                                >
                                  <FileText className="w-4 h-4" />
                                  <span className="text-sm">Download file</span>
                                  <Download className="w-3 h-3 ml-auto" />
                                </a>
                              )}
                            </div>
                          )}
                          <div className="flex items-center gap-1 mt-1 text-xs opacity-70">
                            <span>{formatTime(message.createdAt)}</span>
                            {message.direction === 'OUTBOUND' && (
                              <CheckCheck className="w-3 h-3" />
                            )}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </CardContent>
                <div className="flex-shrink-0 border-t p-4 bg-background">
                  {/* Channel Selector */}
                  <div className="mb-3">
                    <Select
                      value={replyChannel || selectedConversation?.channel || 'WHATSAPP'}
                      onValueChange={(value) => {
                        const channel = value as 'WHATSAPP' | 'SMS' | 'EMAIL';
                        setReplyChannel(channel);
                        // Check if contact has required info for selected channel
                        if (channel === 'WHATSAPP' || channel === 'SMS') {
                          if (!selectedConversation?.contact?.phone) {
                            toast({
                              title: 'Phone number required',
                              description: 'This contact does not have a phone number',
                              variant: 'destructive',
                            });
                            return;
                          }
                        } else if (channel === 'EMAIL') {
                          if (!selectedConversation.contact.email) {
                            toast({
                              title: 'Email required',
                              description: 'This contact does not have an email address',
                              variant: 'destructive',
                            });
                            return;
                          }
                        }
                      }}
                      disabled={replyMutation.isPending || sendMessageViaChannelMutation.isPending}
                    >
                      <SelectTrigger className="w-[140px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedConversation.contact.phone && (
                          <>
                            <SelectItem value="WHATSAPP">
                              <div className="flex items-center gap-2">
                                <MessageCircle className="w-4 h-4 text-green-500" />
                                WhatsApp
                              </div>
                            </SelectItem>
                            <SelectItem value="SMS">
                              <div className="flex items-center gap-2">
                                <MessageSquare className="w-4 h-4 text-blue-500" />
                                SMS
                              </div>
                            </SelectItem>
                          </>
                        )}
                        {selectedConversation.contact.email && (
                          <SelectItem value="EMAIL">
                            <div className="flex items-center gap-2">
                              <Mail className="w-4 h-4 text-purple-500" />
                              Email
                            </div>
                          </SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    {replyChannel && replyChannel !== selectedConversation?.channel && (
                      <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        Sending via {replyChannel === 'WHATSAPP' ? 'WhatsApp' : replyChannel === 'SMS' ? 'SMS' : 'Email'} (different from conversation channel)
                      </p>
                    )}
                  </div>

                  {/* Email Composer for EMAIL channel */}
                  {(replyChannel || selectedConversation?.channel) === 'EMAIL' ? (
                    <EmailComposer
                      onSend={handleReply}
                      placeholder="Type your email message..."
                      disabled={replyMutation.isPending || sendMessageViaChannelMutation.isPending}
                      workspaceId={workspace?.id}
                    />
                  ) : (
                    /* Simple input for WhatsApp/SMS */
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder={
                          replyChannel && replyChannel !== selectedConversation?.channel
                            ? `Send ${replyChannel === 'WHATSAPP' ? 'WhatsApp' : 'SMS'} message...`
                            : 'Type your reply...'
                        }
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleReply(replyText, []);
                          }
                        }}
                        disabled={replyMutation.isPending || sendMessageViaChannelMutation.isPending}
                        className="flex-1"
                      />
                      <Button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleReply(replyText, []);
                        }}
                        disabled={
                          !replyText.trim() ||
                          replyMutation.isPending ||
                          sendMessageViaChannelMutation.isPending
                        }
                        type="button"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        Send
                      </Button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <MessageCircle className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Select a conversation</h3>
                  <p className="text-muted-foreground">
                    Choose a conversation from the list to view messages
                  </p>
                </div>
              </div>
            )}
          </Card>

          {/* Contact Info Sidebar */}
          {showContactSidebar && selectedConversation && (
            <Card className="col-span-4 flex flex-col overflow-hidden">
              <CardHeader className="flex-shrink-0 border-b">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Contact Info</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setShowContactSidebar(false)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent hover:scrollbar-thumb-muted-foreground/30">
                {contactDetails ? (
                  <div className="space-y-6">
                    {/* Avatar & Name */}
                    <div className="flex flex-col items-center gap-3">
                      <Avatar className="w-20 h-20">
                        <AvatarImage src="" />
                        <AvatarFallback className="text-2xl bg-gradient-to-br from-primary/30 to-primary/10">
                          {(contactDetails.firstName?.[0] || '').toUpperCase()}
                          {(contactDetails.lastName?.[0] || '').toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="text-center">
                        <h3 className="font-semibold text-lg">
                          {contactDetails.firstName || contactDetails.lastName
                            ? `${contactDetails.firstName || ''} ${contactDetails.lastName || ''}`.trim()
                            : 'No name'}
                        </h3>
                        {contactDetails.company && (
                          <p className="text-sm text-muted-foreground flex items-center justify-center gap-1 mt-1">
                            <Building className="w-3 h-3" />
                            {contactDetails.company}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Contact Details */}
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Email</label>
                        <p className="text-sm mt-1 flex items-center gap-2">
                          {contactDetails?.email ? (
                            <a
                              href={`mailto:${contactDetails.email}`}
                              className="text-primary hover:underline flex items-center gap-1"
                            >
                              <Mail className="w-3 h-3" />
                              {contactDetails.email}
                            </a>
                          ) : (
                            <span className="text-muted-foreground">No email</span>
                          )}
                        </p>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Phone</label>
                        <p className="text-sm mt-1 flex items-center gap-2">
                          {contactDetails?.phone ? (
                            <a
                              href={`tel:${contactDetails.phone}`}
                              className="text-primary hover:underline flex items-center gap-1"
                            >
                              <Phone className="w-3 h-3" />
                              {contactDetails.phone}
                            </a>
                          ) : (
                            <span className="text-muted-foreground">No phone</span>
                          )}
                        </p>
                      </div>
                      {(contactDetails?.city || contactDetails?.state || contactDetails?.country) && (
                        <div>
                          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Location</label>
                          <p className="text-sm mt-1 flex items-center gap-1 text-muted-foreground">
                            <MapPin className="w-3 h-3" />
                            {[contactDetails.city, contactDetails.state, contactDetails.country].filter(Boolean).join(', ') || 'No location'}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Tags */}
                    {contactDetails?.tags && contactDetails.tags.length > 0 && (
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Tags</label>
                        <div className="flex flex-wrap gap-2">
                          {contactDetails.tags.map((tag: string) => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                              <Tag className="w-3 h-3 mr-1" />
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Consent Status */}
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Consent</label>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2">
                            <Mail className="w-3 h-3" />
                            Email
                          </span>
                          {contactDetails?.consentEmail ? (
                            <CheckCircle2 className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2">
                            <MessageSquare className="w-3 h-3" />
                            SMS
                          </span>
                          {contactDetails?.consentSMS ? (
                            <CheckCircle2 className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2">
                            <MessageCircle className="w-3 h-3" />
                            WhatsApp
                          </span>
                          {contactDetails?.consentWA ? (
                            <CheckCircle2 className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircle className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Status */}
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Status</label>
                      <Badge
                        variant={
                          contactDetails?.status === 'ACTIVE' ? 'default' :
                          contactDetails?.status === 'UNSUBSCRIBED' ? 'destructive' :
                          'secondary'
                        }
                      >
                        {contactDetails?.status}
                      </Badge>
                    </div>

                    {/* Engagement Scores */}
                    {(contactDetails?.emailScore || contactDetails?.smsScore || contactDetails?.waScore) && (
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Engagement</label>
                        <div className="space-y-2">
                          {contactDetails?.emailScore !== null && contactDetails?.emailScore !== undefined && (
                            <div>
                              <div className="flex justify-between text-xs mb-1">
                                <span>Email</span>
                                <span>{Math.round(contactDetails?.emailScore || 0 * 100)}%</span>
                              </div>
                              <div className="w-full bg-muted rounded-full h-1.5">
                                <div
                                  className="bg-primary h-1.5 rounded-full"
                                  style={{ width: `${Math.min((contactDetails?.emailScore || 0) * 100, 100)}%` }}
                                />
                              </div>
                            </div>
                          )}
                          {contactDetails?.smsScore !== null && contactDetails?.smsScore !== undefined && (
                            <div>
                              <div className="flex justify-between text-xs mb-1">
                                <span>SMS</span>
                                <span>{Math.round((contactDetails?.smsScore || 0) * 100)}%</span>
                              </div>
                              <div className="w-full bg-muted rounded-full h-1.5">
                                <div
                                  className="bg-primary h-1.5 rounded-full"
                                  style={{ width: `${Math.min((contactDetails?.smsScore || 0) * 100, 100)}%` }}
                                />
                              </div>
                            </div>
                          )}
                          {contactDetails?.waScore !== null && contactDetails?.waScore !== undefined && (
                            <div>
                              <div className="flex justify-between text-xs mb-1">
                                <span>WhatsApp</span>
                                <span>{Math.round((contactDetails?.waScore || 0) * 100)}%</span>
                              </div>
                              <div className="w-full bg-muted rounded-full h-1.5">
                                <div
                                  className="bg-primary h-1.5 rounded-full"
                                  style={{ width: `${Math.min((contactDetails?.waScore || 0) * 100, 100)}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  ) : (
                    <div className="text-center py-8">
                      <div className="w-8 h-8 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin mb-4" />
                      <p className="text-muted-foreground">Loading contact details...</p>
                    </div>
                  )}
              </CardContent>
            </Card>
          )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Media Preview Dialog */}
      <Dialog open={!!selectedMedia} onOpenChange={(open) => !open && setSelectedMedia(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Media Preview</DialogTitle>
          </DialogHeader>
          {selectedMedia && (
            <div className="mt-4">
              {selectedMedia.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                <img
                  src={selectedMedia}
                  alt="Preview"
                  className="w-full h-auto rounded-lg"
                />
              ) : (
                <a
                  href={selectedMedia}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center p-8 border rounded-lg hover:bg-muted transition-colors"
                >
                  <FileText className="w-12 h-12 text-muted-foreground" />
                </a>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function InboxPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <InboxPageContent />
    </Suspense>
  );
}

