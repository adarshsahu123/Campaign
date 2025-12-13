'use client';

import { useState } from 'react';
import { X, Mail, Phone, Building, MapPin, Tag, Calendar, Edit } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-store';
import { formatDateTime } from '@/lib/utils';
import type { Contact } from '@/types/api';

interface ContactProfileDrawerProps {
  contactId: string | null;
  onClose: () => void;
  onEdit: (id: string) => void;
}

export function ContactProfileDrawer({
  contactId,
  onClose,
  onEdit,
}: ContactProfileDrawerProps) {
  const { workspace } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'details' | 'activity'>('details');

  const { data: contact, isLoading } = useQuery<Contact>({
    queryKey: ['contact', contactId],
    queryFn: async () => {
      return api.get<Contact>(`/contacts/${contactId}?workspaceId=${workspace?.id}`);
    },
    enabled: !!contactId && !!workspace?.id,
  });

  if (!contactId) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="flex-1 bg-background/80 backdrop-blur-sm"
        />

        {/* Drawer */}
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          className="w-full max-w-md bg-card border-l border-border shadow-xl flex flex-col"
        >
          {/* Header */}
          <div className="p-6 border-b border-border flex items-center justify-between">
            <h2 className="text-xl font-heading font-bold">Contact Details</h2>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="p-6 text-center">
                <div className="w-8 h-8 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin mb-4" />
                <p className="text-muted-foreground">Loading...</p>
              </div>
            ) : contact ? (
              <>
                {/* Profile Header */}
                <div className="p-6 border-b border-border">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="text-2xl font-heading font-bold mb-1">
                        {contact.firstName || contact.lastName
                          ? `${contact.firstName || ''} ${contact.lastName || ''}`.trim()
                          : 'No name'}
                      </h3>
                      {contact.company && (
                        <p className="text-muted-foreground">{contact.company}</p>
                      )}
                    </div>
                    <Button variant="outline" size="sm" onClick={() => onEdit(contact.id)}>
                      <Edit className="w-4 h-4 mr-2" />
                      Edit
                    </Button>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge
                      variant={
                        contact.status === 'ACTIVE'
                          ? 'success'
                          : contact.status === 'UNSUBSCRIBED'
                          ? 'warning'
                          : 'secondary'
                      }
                    >
                      {contact.status || 'ACTIVE'}
                    </Badge>
                    {contact.consentEmail && (
                      <Badge variant="email">Email</Badge>
                    )}
                    {contact.consentSMS && (
                      <Badge variant="sms">SMS</Badge>
                    )}
                    {contact.consentWA && (
                      <Badge variant="whatsapp">WhatsApp</Badge>
                    )}
                  </div>
                </div>

                {/* Tabs */}
                <div className="border-b border-border">
                  <div className="flex">
                    <button
                      onClick={() => setActiveTab('details')}
                      className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
                        activeTab === 'details'
                          ? 'text-primary border-b-2 border-primary'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Details
                    </button>
                    <button
                      onClick={() => setActiveTab('activity')}
                      className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
                        activeTab === 'activity'
                          ? 'text-primary border-b-2 border-primary'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Activity
                    </button>
                  </div>
                </div>

                {/* Tab Content */}
                <div className="p-6 space-y-6">
                  {activeTab === 'details' ? (
                    <>
                      {/* Contact Info */}
                      <div className="space-y-4">
                        <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                          Contact Information
                        </h4>

                        {contact.email && (
                          <div className="flex items-start gap-3">
                            <Mail className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <div className="text-sm text-muted-foreground">Email</div>
                              <div className="font-medium">{contact.email}</div>
                            </div>
                          </div>
                        )}

                        {contact.phone && (
                          <div className="flex items-start gap-3">
                            <Phone className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <div className="text-sm text-muted-foreground">Phone</div>
                              <div className="font-medium">{contact.phone}</div>
                            </div>
                          </div>
                        )}

                        {contact.company && (
                          <div className="flex items-start gap-3">
                            <Building className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <div className="text-sm text-muted-foreground">Company</div>
                              <div className="font-medium">{contact.company}</div>
                            </div>
                          </div>
                        )}

                        {(contact.city || contact.state || contact.country) && (
                          <div className="flex items-start gap-3">
                            <MapPin className="w-5 h-5 text-muted-foreground mt-0.5" />
                            <div>
                              <div className="text-sm text-muted-foreground">Location</div>
                              <div className="font-medium">
                                {[contact.city, contact.state, contact.country]
                                  .filter(Boolean)
                                  .join(', ')}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Tags */}
                      {contact.tags && contact.tags.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-3">
                            Tags
                          </h4>
                          <div className="flex items-center gap-2 flex-wrap">
                            {contact.tags.map((tag: string) => (
                              <Badge key={tag} variant="secondary">
                                <Tag className="w-3 h-3 mr-1" />
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Metadata */}
                      <div className="pt-4 border-t border-border">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="w-4 h-4" />
                          <span>Created {formatDateTime(contact.createdAt)}</span>
                        </div>
                        {contact.updatedAt && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-2">
                            <Calendar className="w-4 h-4" />
                            <span>Updated {formatDateTime(contact.updatedAt)}</span>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="space-y-4">
                      <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
                        Recent Activity
                      </h4>
                      {contact.events && contact.events.length > 0 ? (
                        <div className="space-y-3">
                          {contact.events.map((event: any) => (
                            <div
                              key={event.id}
                              className="p-3 rounded-lg bg-muted/50 border border-border"
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-medium text-sm">{event.type}</span>
                                <span className="text-xs text-muted-foreground">
                                  {formatDateTime(event.timestamp)}
                                </span>
                              </div>
                              {event.payload && (
                                <div className="text-xs text-muted-foreground">
                                  {JSON.stringify(event.payload, null, 2)}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          No activity recorded yet
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="p-6 text-center">
                <p className="text-muted-foreground">Contact not found</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

