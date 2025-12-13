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
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isConnected } = useWebSocket();

  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(
    searchParams.get('id') || null
  );
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [replyText, setReplyText] = useState('');
  const [selectedChannel, setSelectedChannel] = useState<'WHATSAPP' | 'SMS' | 'EMAIL'>('WHATSAPP');

  // Fetch conversations
  const { data: conversationsData, isLoading } = useQuery<ConversationsResponse>({
    queryKey: ['conversations', workspace?.id, page, search, selectedChannel],
    queryFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        page: page.toString(),
        limit: '25',
        channel: selectedChannel,
        ...(search && { search }),
      });
      return api.get<ConversationsResponse>(`/conversations?${params}`);
    },
    enabled: !!workspace?.id,
    // Only poll if WebSocket is disconnected (fallback)
    refetchInterval: isConnected ? false : 30000,
  });

  // Fetch selected conversation details
  const { data: conversationDetails, isLoading: isLoadingConversation, error: conversationError } = useQuery({
    queryKey: ['conversation', selectedConversationId, workspace?.id],
    queryFn: async () => {
      if (!selectedConversationId || !workspace?.id) return null;
      console.log('Fetching conversation:', selectedConversationId);
      const response = await api.get(`/conversations/${selectedConversationId}?workspaceId=${workspace?.id}`);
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

  // Send reply mutation
  const replyMutation = useMutation({
    mutationFn: async (content: string) => {
      return api.post(
        `/conversations/${selectedConversationId}/reply?workspaceId=${workspace?.id}`,
        { content }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['conversation', selectedConversationId] });
      setReplyText('');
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

  const handleReply = () => {
    if (!replyText.trim() || !selectedConversationId) return;
    replyMutation.mutate(replyText);
  };

  const conversations = conversationsData?.data || [];
  // API returns the conversation object directly, not wrapped in data
  const selectedConversation = conversationDetails || null;

  return (
    <div className="min-h-screen bg-background">
      <Header />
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
            <div className="grid grid-cols-12 gap-6 h-[calc(100vh-200px)]">
              {/* Conversations List */}
          <Card className="col-span-4 flex flex-col overflow-hidden">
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
                            <h3 className="font-semibold text-base truncate">
                              {conversation.contact.firstName || conversation.contact.lastName
                                ? `${conversation.contact.firstName || ''} ${conversation.contact.lastName || ''}`.trim()
                                : conversation.contact.phone || conversation.contact.email || 'Unknown'}
                            </h3>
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
          <Card className="col-span-8 flex flex-col overflow-hidden">
            {selectedConversation ? (
              <>
                <CardHeader className="flex-shrink-0 border-b">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>
                        {selectedConversation.contact.firstName || selectedConversation.contact.lastName
                          ? `${selectedConversation.contact.firstName || ''} ${selectedConversation.contact.lastName || ''}`.trim()
                          : selectedConversation.contact.phone || selectedConversation.contact.email || 'Unknown'}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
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
                      </p>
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
                            <img
                              src={message.mediaUrl}
                              alt="Media"
                              className="mt-2 rounded max-w-full"
                            />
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
                  {selectedConversation.channel === 'WHATSAPP' ? (
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="Type your reply..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleReply();
                          }
                        }}
                        disabled={replyMutation.isPending}
                      />
                      <Button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleReply();
                        }}
                        disabled={!replyText.trim() || replyMutation.isPending}
                        type="button"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        Send
                      </Button>
                    </div>
                  ) : selectedConversation.channel === 'EMAIL' ? (
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="Type your reply..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleReply();
                          }
                        }}
                        disabled={replyMutation.isPending}
                      />
                      <Button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleReply();
                        }}
                        disabled={!replyText.trim() || replyMutation.isPending}
                        type="button"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        Send
                      </Button>
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-sm text-muted-foreground">
                        SMS replies are not yet supported.
                      </p>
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
            </div>
          </TabsContent>
        </Tabs>
      </div>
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

