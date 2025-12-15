'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Search,
  Plus,
  Upload,
  Download,
  MoreVertical,
  Mail,
  Phone,
  Tag,
  Filter,
  X,
  Edit,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/auth-store';
import { formatNumber } from '@/lib/utils';
import { useErrorHandler } from '@/hooks/use-error-handler';
import { ContactProfileDrawer } from '@/components/contacts/contact-profile-drawer';
import { AddContactDialog } from '@/components/contacts/add-contact-dialog';
import { EditContactDialog } from '@/components/contacts/edit-contact-dialog';
import type { ContactsResponse, ContactStats, Contact } from '@/types/api';

export default function ContactsPage() {
  const router = useRouter();
  const { workspace } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { handleError } = useErrorHandler();

  const [search, setSearch] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all'); // 'all', 'active', 'unsubscribed'
  const [page, setPage] = useState(1);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editContactId, setEditContactId] = useState<string | null>(null);

  // Fetch contacts
  const { data, isLoading } = useQuery<ContactsResponse>({
    queryKey: ['contacts', workspace?.id, page, search, selectedTags, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        page: page.toString(),
        limit: '25',
        ...(search && { search }),
        ...(selectedTags.length > 0 && { tags: selectedTags.join(',') }),
        ...(statusFilter !== 'all' && { status: statusFilter === 'unsubscribed' ? 'UNSUBSCRIBED' : 'ACTIVE' }),
      });
      return api.get<ContactsResponse>(`/contacts?${params}`);
    },
    enabled: !!workspace?.id,
  });

  // Fetch stats
  const { data: stats } = useQuery<ContactStats>({
    queryKey: ['contacts-stats', workspace?.id],
    queryFn: async () => {
      return api.get<ContactStats>(`/contacts/stats?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id,
  });

  // Fetch all tags
  const { data: allTags } = useQuery({
    queryKey: ['contacts-tags', workspace?.id],
    queryFn: async () => {
      return api.get<string[]>(`/contacts/tags?workspaceId=${workspace?.id}`);
    },
    enabled: !!workspace?.id,
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.delete(`/contacts/${id}?workspaceId=${workspace?.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      queryClient.invalidateQueries({ queryKey: ['contacts-stats'] });
      toast({
        title: 'Contact deleted',
        description: 'Contact has been removed successfully',
      });
    },
  });

  // Export handler
  const handleExport = async (format: 'csv' | 'xlsx' = 'csv') => {
    try {
      const params = new URLSearchParams({
        workspaceId: workspace?.id || '',
        format,
        ...(search && { search }),
        ...(selectedTags.length > 0 && { tags: selectedTags.join(',') }),
      });

      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const token = typeof window !== 'undefined' 
        ? localStorage.getItem('accessToken') 
        : null;

      const response = await fetch(`${API_URL}/api/v1/contacts/export?${params}`, {
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contacts-export-${new Date().toISOString().split('T')[0]}.${format === 'xlsx' ? 'xlsx' : 'csv'}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: 'Export started',
        description: `Your contacts are being exported as ${format.toUpperCase()}`,
      });
    } catch (error: any) {
      handleError(error, {
        title: 'Export failed',
        description: 'Could not export contacts',
      });
    }
  };

  // Bulk delete
  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      return api.post(`/contacts/bulk-delete?workspaceId=${workspace?.id}`, { ids });
    },
    onSuccess: () => {
      setSelectedContacts([]);
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      queryClient.invalidateQueries({ queryKey: ['contacts-stats'] });
      toast({
        title: 'Contacts deleted',
        description: `${selectedContacts.length} contacts removed`,
      });
    },
  });

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this contact?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleBulkDelete = () => {
    if (selectedContacts.length === 0) return;
    if (confirm(`Delete ${selectedContacts.length} selected contacts?`)) {
      bulkDeleteMutation.mutate(selectedContacts);
    }
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
    setPage(1);
  };

  const toggleSelectContact = (id: string) => {
    setSelectedContacts((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const contacts = data?.data || [];
  const pagination = data?.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 };

  return (
    <>
      <Header
        title="Contacts"
        description="Manage your contact database"
      />

      <div className="p-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">Total Contacts</div>
              <div className="text-2xl font-bold">{formatNumber(stats?.total || 0)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">Active</div>
              <div className="text-2xl font-bold text-emerald-500">
                {formatNumber(stats?.subscribed || 0)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">With Email</div>
              <div className="text-2xl font-bold">{formatNumber(stats?.withEmail || 0)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">With Phone</div>
              <div className="text-2xl font-bold">{formatNumber(stats?.withPhone || 0)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground mb-1">Tagged</div>
              <div className="text-2xl font-bold">{formatNumber(stats?.withTags || 0)}</div>
            </CardContent>
          </Card>
        </div>

        {/* Actions Bar */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row gap-4">
              {/* Search */}
              <div className="flex-1">
                <Input
                  placeholder="Search contacts..."
                  icon={<Search className="w-4 h-4" />}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-muted-foreground">Status:</span>
                <div className="flex gap-1">
                  <Button
                    variant={statusFilter === 'all' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setStatusFilter('all');
                      setPage(1);
                    }}
                  >
                    All
                  </Button>
                  <Button
                    variant={statusFilter === 'active' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setStatusFilter('active');
                      setPage(1);
                    }}
                  >
                    Active
                  </Button>
                  <Button
                    variant={statusFilter === 'unsubscribed' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setStatusFilter('unsubscribed');
                      setPage(1);
                    }}
                  >
                    Unsubscribed
                  </Button>
                </div>
              </div>

              {/* Tag Filters */}
              {allTags && allTags.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  {allTags.slice(0, 5).map((tag) => (
                    <Badge
                      key={tag}
                      variant={selectedTags.includes(tag) ? 'default' : 'outline'}
                      className="cursor-pointer"
                      onClick={() => toggleTag(tag)}
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                {selectedContacts.length > 0 && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleBulkDelete}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete ({selectedContacts.length})
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/contacts/import')}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleExport('csv')}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export
                </Button>
                <Button variant="gradient" size="sm" onClick={() => setShowAddDialog(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Contact
                </Button>
              </div>
            </div>

            {/* Active Filters */}
            {(search || selectedTags.length > 0) && (
              <div className="flex items-center gap-2 mt-3 flex-wrap">
                <span className="text-sm text-muted-foreground">Filters:</span>
                {search && (
                  <Badge variant="secondary" className="gap-1">
                    Search: {search}
                    <X
                      className="w-3 h-3 cursor-pointer"
                      onClick={() => setSearch('')}
                    />
                  </Badge>
                )}
                {selectedTags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1">
                    {tag}
                    <X
                      className="w-3 h-3 cursor-pointer"
                      onClick={() => toggleTag(tag)}
                    />
                  </Badge>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setSelectedTags([]);
                  }}
                >
                  Clear all
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contacts Table */}
        <Card>
          <CardHeader>
            <CardTitle>
              Contacts ({formatNumber(pagination.total)})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin mb-4" />
                <p className="text-muted-foreground">Loading contacts...</p>
              </div>
            ) : contacts.length === 0 ? (
              <div className="text-center py-12">
                <UserPlus className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No contacts found</h3>
                <p className="text-muted-foreground mb-4">
                  {search || selectedTags.length > 0
                    ? 'Try adjusting your filters'
                    : 'Get started by importing or adding your first contact'}
                </p>
                <Button variant="gradient" onClick={() => setShowAddDialog(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Contact
                </Button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-sm text-muted-foreground border-b">
                        <th className="pb-3 px-4 w-12">
                          <input
                            type="checkbox"
                            checked={
                              selectedContacts.length === contacts.length &&
                              contacts.length > 0
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedContacts(contacts.map((c: any) => c.id));
                              } else {
                                setSelectedContacts([]);
                              }
                            }}
                            className="rounded"
                          />
                        </th>
                        <th className="pb-3 px-4 font-medium">Name</th>
                        <th className="pb-3 px-4 font-medium">Email</th>
                        <th className="pb-3 px-4 font-medium">Phone</th>
                        <th className="pb-3 px-4 font-medium">Tags</th>
                        <th className="pb-3 px-4 font-medium">Status</th>
                        <th className="pb-3 px-4 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {contacts.map((contact: any) => (
                        <motion.tr
                          key={contact.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="table-row-hover cursor-pointer"
                          onClick={() => setSelectedContactId(contact.id)}
                        >
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={selectedContacts.includes(contact.id)}
                              onChange={() => toggleSelectContact(contact.id)}
                              className="rounded"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium">
                              {contact.firstName || contact.lastName
                                ? `${contact.firstName || ''} ${contact.lastName || ''}`.trim()
                                : 'No name'}
                            </div>
                            {contact.company && (
                              <div className="text-xs text-muted-foreground">
                                {contact.company}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {contact.email ? (
                              <div className="flex items-center gap-2">
                                <Mail className="w-3 h-3 text-muted-foreground" />
                                <span>{contact.email}</span>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {contact.phone ? (
                              <div className="flex items-center gap-2">
                                <Phone className="w-3 h-3 text-muted-foreground" />
                                <span>{contact.phone}</span>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1 flex-wrap">
                              {contact.tags && contact.tags.length > 0 ? (
                                contact.tags.slice(0, 2).map((tag: string) => (
                                  <Badge key={tag} variant="secondary" className="text-xs">
                                    {tag}
                                  </Badge>
                                ))
                              ) : (
                                <span className="text-muted-foreground text-xs">—</span>
                              )}
                              {contact.tags && contact.tags.length > 2 && (
                                <Badge variant="outline" className="text-xs">
                                  +{contact.tags.length - 2}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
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
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditContactId(contact.id);
                                  setShowEditDialog(true);
                                }}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive"
                                onClick={() => handleDelete(contact.id)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t">
                    <div className="text-sm text-muted-foreground">
                      Showing {((page - 1) * pagination.limit) + 1} to{' '}
                      {Math.min(page * pagination.limit, pagination.total)} of{' '}
                      {formatNumber(pagination.total)} contacts
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        disabled={page === 1}
                      >
                        Previous
                      </Button>
                      <div className="text-sm">
                        Page {page} of {pagination.totalPages}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                        disabled={page === pagination.totalPages}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Contact Profile Drawer */}
      <ContactProfileDrawer
        contactId={selectedContactId}
        onClose={() => setSelectedContactId(null)}
        onEdit={(id) => {
          setSelectedContactId(null);
          setEditContactId(id);
          setShowEditDialog(true);
        }}
      />

      {/* Add Contact Dialog */}
      <AddContactDialog
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
      />

      {/* Edit Contact Dialog */}
      <EditContactDialog
        contactId={editContactId}
        open={showEditDialog}
        onClose={() => {
          setShowEditDialog(false);
          setEditContactId(null);
        }}
      />
    </>
  );
}

