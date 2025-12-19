import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { LoggerService } from '@/common/logger/logger.service';
import { UserRole } from '@viziqo/database';
import { SendGridProvider } from '@/modules/messaging/providers/email/sendgrid.provider';
import * as crypto from 'crypto';

export interface CreateWorkspaceMemberDto {
  email: string;
  role?: UserRole;
}

export interface UpdateWorkspaceMemberDto {
  role?: UserRole;
  isActive?: boolean;
}

export interface TransferOwnershipDto {
  newOwnerUserId: string;
}

export interface AcceptInvitationDto {
  token: string;
}

@Injectable()
export class WorkspaceMembersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly logger: LoggerService,
    private readonly sendGridProvider: SendGridProvider,
  ) {
    this.logger.setContext('WorkspaceMembersService');
  }

  /**
   * Get all members of a workspace (primary + guest members) and pending invitations
   */
  async findAll(workspaceId: string, tenantId: string) {
    const workspace = await this.db.workspace.findFirst({
      where: { id: workspaceId },
      include: {
        tenant: true,
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    // Get primary members (users whose primary workspaceId matches)
    const primaryMembers = await this.db.user.findMany({
      where: { 
        workspaceId,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatar: true,
        role: true,
        tenantId: true,
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Get guest members (via WorkspaceMember table)
    const guestMemberships = await this.db.workspaceMember.findMany({
      where: {
        workspaceId,
        isPrimary: false,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            avatar: true,
            tenantId: true,
            isActive: true,
            createdAt: true,
            lastLoginAt: true,
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    // Get pending invitations (not accepted and not expired)
    const invitations = await this.db.workspaceInvitation.findMany({
      where: {
        workspaceId,
        isAccepted: false,
        // Also filter out expired invitations
        OR: [
          { isExpired: false },
          { tokenExpiry: { gt: new Date() } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });

    // Type definitions for better type safety
    type PrimaryMember = {
      id: string;
      email: string;
      firstName: string | null;
      lastName: string | null;
      avatar: string | null;
      role: UserRole;
      tenantId: string;
      isActive: boolean;
      createdAt: Date;
      lastLoginAt: Date | null;
    };

    type GuestMembership = {
      id: string;
      workspaceId: string;
      userId: string;
      role: UserRole;
      isPrimary: boolean;
      user: {
        id: string;
        email: string;
        firstName: string | null;
        lastName: string | null;
        avatar: string | null;
        tenantId: string;
        isActive: boolean;
        createdAt: Date;
        lastLoginAt: Date | null;
      };
    };

    type Invitation = {
      id: string;
      email: string;
      role: UserRole;
      isAccepted: boolean;
      isExpired: boolean;
      tokenExpiry: Date;
      invitedBy: string;
      createdAt: Date;
    };

    // Combine primary and guest members
    const allMembers = [
      ...primaryMembers.map((user: PrimaryMember) => ({
        id: user.id,
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        avatar: user.avatar,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
        isPrimary: true,
        isGuest: false,
        isCrossTenant: user.tenantId !== workspace.tenantId,
      })),
      ...guestMemberships
        .filter((m: GuestMembership) => m.user.isActive) // Only active guest members
        .map((membership: GuestMembership) => ({
          id: membership.user.id,
          userId: membership.user.id,
          email: membership.user.email,
          firstName: membership.user.firstName,
          lastName: membership.user.lastName,
          avatar: membership.user.avatar,
          role: membership.role, // Use role from membership, not user's primary role
          isActive: membership.user.isActive,
          createdAt: membership.user.createdAt,
          lastLoginAt: membership.user.lastLoginAt,
          isPrimary: false,
          isGuest: true,
          isCrossTenant: membership.user.tenantId !== workspace.tenantId,
        })),
    ];

    return {
      members: allMembers,
      invitations: invitations.map((invitation: Invitation) => ({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        isAccepted: invitation.isAccepted,
        isExpired: invitation.isExpired || new Date(invitation.tokenExpiry) < new Date(),
        tokenExpiry: invitation.tokenExpiry,
        invitedBy: invitation.invitedBy,
        createdAt: invitation.createdAt,
      })),
    };
  }

  /**
   * Invite a member to workspace (by email)
   * Creates invitation if user doesn't exist, or moves user to workspace if exists
   */
  async create(workspaceId: string, tenantId: string, inviterUserId: string, dto: CreateWorkspaceMemberDto) {
    const workspace = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const email = dto.email.toLowerCase();

    // Check if user exists (in any tenant - for cross-tenant invitations)
    const user = await this.db.user.findFirst({
      where: {
        email,
      },
    });

    if (user) {
      // User exists (could be in same tenant or different tenant)
      // Check if already a member of this workspace (primary or guest)
      const isPrimaryMember = user.workspaceId === workspaceId;
      const existingGuestMember = await this.db.workspaceMember.findFirst({
        where: {
          workspaceId,
          userId: user.id,
        },
      });

      if (isPrimaryMember || existingGuestMember) {
        throw new BadRequestException('User is already a member of this workspace');
      }

      // Check for existing pending invitation
      const existingInvitation = await this.db.workspaceInvitation.findFirst({
        where: {
          workspaceId,
          email,
          isAccepted: false,
          isExpired: false,
        },
      });

      if (existingInvitation) {
        throw new BadRequestException('Invitation already sent to this email');
      }

      // Create invitation for existing user (same tenant or cross-tenant)
      const token = crypto.randomBytes(32).toString('hex');
      const invitation = await this.db.workspaceInvitation.create({
        data: {
          workspaceId,
          email,
          role: dto.role || 'MEMBER',
          token,
          tokenExpiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          invitedBy: inviterUserId,
        },
      });

      // Send invitation email with accept-invitation URL (user already exists)
      await this.sendInvitationEmail(email, workspace, token, true);

      return { invitation, message: 'Invitation sent to existing user' };
    } else {
      // User doesn't exist - create invitation
      const existingInvitation = await this.db.workspaceInvitation.findFirst({
        where: {
          workspaceId,
          email,
          isAccepted: false,
          isExpired: false,
        },
      });

      if (existingInvitation) {
        throw new BadRequestException('Invitation already sent to this email');
      }

      const token = crypto.randomBytes(32).toString('hex');
      const invitation = await this.db.workspaceInvitation.create({
        data: {
          workspaceId,
          email,
          role: dto.role || 'MEMBER',
          token,
          tokenExpiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          invitedBy: inviterUserId,
        },
      });

      // Send invitation email
      await this.sendInvitationEmail(email, workspace, token, false);

      return { invitation, message: 'Invitation sent' };
    }
  }

  /**
   * Helper method to send invitation email
   */
  private async sendInvitationEmail(
    email: string,
    workspace: { id: string; name: string },
    token: string,
    isExistingUser: boolean,
  ) {
    // Single smart link that automatically routes based on user state
    // Use FRONTEND_URL (single source of truth for frontend URL)
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const inviteUrl = `${frontendUrl}/invite?token=${token}`;

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <meta http-equiv="X-UA-Compatible" content="IE=edge">
          <style>
            @media only screen and (max-width: 600px) {
              .container { width: 100% !important; }
              .button { width: 100% !important; padding: 14px !important; }
            }
          </style>
        </head>
        <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6; line-height: 1.6;">
          <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #f3f4f6; padding: 20px 0;">
            <tr>
              <td align="center" style="padding: 20px 0;">
                <table role="presentation" class="container" style="max-width: 600px; width: 100%; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
                  <!-- Header with Gradient -->
                  <tr>
                    <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center;">
                      <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                        🎉 You're Invited!
                      </h1>
                    </td>
                  </tr>
                  
                  <!-- Main Content -->
                  <tr>
                    <td style="padding: 40px 30px;">
                      <p style="font-size: 18px; color: #1f2937; margin: 0 0 16px 0; font-weight: 600;">
                        Hi there! 👋
                      </p>
                      <p style="font-size: 16px; color: #4b5563; margin: 0 0 24px 0; line-height: 1.7;">
                        You've been invited to join <strong style="color: #667eea;">${workspace.name}</strong> on VIZIQO.
                      </p>
                      
                      <!-- Workspace Card -->
                      <div style="background: linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%); border-left: 4px solid #667eea; padding: 20px; border-radius: 8px; margin: 24px 0;">
                        <p style="margin: 0 0 8px 0; font-size: 14px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600;">
                          Workspace
                        </p>
                        <p style="margin: 0; font-size: 20px; color: #1f2937; font-weight: 700;">
                          ${workspace.name}
                        </p>
                      </div>
                      
                      <p style="font-size: 16px; color: #4b5563; margin: 24px 0; line-height: 1.7;">
                        Click the button below to accept the invitation and get started:
                      </p>
                      
                      <!-- CTA Button -->
                      <table role="presentation" style="width: 100%; margin: 32px 0;">
                        <tr>
                          <td align="center" style="padding: 0;">
                            <a href="${inviteUrl}" class="button" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; padding: 16px 40px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: 600; font-size: 16px; box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4); transition: all 0.3s ease;">
                              ✨ Accept Invitation
                            </a>
                          </td>
                        </tr>
                      </table>
                      
                      <!-- Alternative Link -->
                      <p style="font-size: 14px; color: #6b7280; margin: 24px 0 0 0; text-align: center;">
                        Or copy and paste this link into your browser:
                      </p>
                      <p style="font-size: 12px; color: #9ca3af; margin: 8px 0 24px 0; word-break: break-all; text-align: center; padding: 12px; background: #f9fafb; border-radius: 6px;">
                        ${inviteUrl}
                      </p>
                      
                      <!-- Info Box -->
                      <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 6px; margin: 24px 0;">
                        <p style="margin: 0; font-size: 14px; color: #92400e;">
                          ⏰ <strong>This invitation expires in 7 days.</strong> Make sure to accept it before then!
                        </p>
                      </div>
                    </td>
                  </tr>
                  
                  <!-- Footer -->
                  <tr>
                    <td style="background: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
                      <p style="margin: 0 0 12px 0; font-size: 14px; color: #6b7280;">
                        Powered by <strong style="color: #667eea;">VIZIQO</strong>
                      </p>
                      <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                        Multi-Channel Marketing Automation Platform
                      </p>
                      <p style="margin: 16px 0 0 0; font-size: 12px; color: #9ca3af;">
                        If you didn't expect this invitation, you can safely ignore this email.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `;

    await this.sendGridProvider.send({
      to: email,
      subject: `🎉 You're invited to join ${workspace.name} on VIZIQO`,
      content: {
        html: htmlContent,
        text: `You've been invited to join ${workspace.name} on VIZIQO.\n\nAccept your invitation: ${inviteUrl}\n\nThis invitation expires in 7 days.\n\nIf you didn't expect this invitation, you can safely ignore this email.`,
      },
    });
  }

  /**
   * Get all workspaces for a user (primary + guest memberships)
   * Returns both primary workspace and guest workspaces (including cross-tenant)
   */
  async getUserWorkspaces(userId: string, tenantId: string) {
    // Fetch user with ALL workspace memberships (both primary and guest)
    // We need to get the primary membership to identify the actual primary workspace
    const user = await this.db.user.findUnique({
      where: { id: userId },
      include: {
        workspace: {
          // Current workspace (from workspaceId) - may be primary or guest
          include: {
            tenant: true,
          },
        },
        workspaceMembers: {
          // Get ALL memberships to find primary and guest
          include: {
            workspace: {
              include: {
                tenant: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Find the actual primary workspace (where isPrimary: true)
    type WorkspaceMembershipWithWorkspace = {
      id: string;
      workspaceId: string;
      userId: string;
      role: UserRole;
      isPrimary: boolean;
      workspace: {
        id: string;
        name: string;
        slug: string;
        isDefault: boolean;
        createdAt: Date;
        tenantId: string;
        tenant: {
          id: string;
          name: string;
        };
      };
    };

    const primaryMembership = user.workspaceMembers.find((m: WorkspaceMembershipWithWorkspace) => m.isPrimary === true);
    const guestMemberships = user.workspaceMembers.filter((m: WorkspaceMembershipWithWorkspace) => m.isPrimary === false);

    // Debug logging to help troubleshoot
    this.logger.log(
      `[getUserWorkspaces] User ${userId} - Current workspace: ${user.workspaceId}, Tenant: ${user.tenantId}, Primary membership: ${primaryMembership ? primaryMembership.workspaceId : 'none'}, Guest memberships: ${guestMemberships.length}`,
    );

    const workspaces: Array<{
      id: string;
      name: string;
      slug: string;
      isDefault: boolean;
      createdAt: Date;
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
    }> = [];

    // Add primary workspace (the one where isPrimary: true, not the current workspace)
    if (primaryMembership) {
      const primaryWorkspaceMemberCount = await this.db.user.count({
        where: { workspaceId: primaryMembership.workspace.id },
      });
      const guestMemberCount = await this.db.workspaceMember.count({
        where: { workspaceId: primaryMembership.workspace.id, isPrimary: false },
      });

      workspaces.push({
        id: primaryMembership.workspace.id,
        name: primaryMembership.workspace.name,
        slug: primaryMembership.workspace.slug,
        isDefault: primaryMembership.workspace.isDefault,
        createdAt: primaryMembership.workspace.createdAt,
        isPrimary: true,
        isCurrent: user.workspaceId === primaryMembership.workspace.id, // Check if primary is current
        isGuest: false,
        isCrossTenant: false,
        role: primaryMembership.role,
        tenant: {
          id: primaryMembership.workspace.tenant.id,
          name: primaryMembership.workspace.tenant.name,
        },
        memberCount: primaryWorkspaceMemberCount + guestMemberCount,
      });
    }

    // Add guest workspaces (exclude primary workspace to avoid duplicates)
    for (const membership of guestMemberships) {
      // Skip if this is the user's primary workspace (already added above)
      // This prevents showing the same workspace twice
      if (primaryMembership && membership.workspaceId === primaryMembership.workspace.id) {
        continue;
      }

      const primaryMemberCount = await this.db.user.count({
        where: { workspaceId: membership.workspace.id },
      });
      const guestMemberCount = await this.db.workspaceMember.count({
        where: { workspaceId: membership.workspace.id, isPrimary: false },
      });

      workspaces.push({
        id: membership.workspace.id,
        name: membership.workspace.name,
        slug: membership.workspace.slug,
        isDefault: membership.workspace.isDefault,
        createdAt: membership.workspace.createdAt,
        isPrimary: false,
        isCurrent: membership.workspaceId === user.workspaceId, // Check if this is the current workspace
        isGuest: true,
        isCrossTenant: membership.workspace.tenantId !== user.tenantId,
        role: membership.role,
        tenant: {
          id: membership.workspace.tenant.id,
          name: membership.workspace.tenant.name,
        },
        memberCount: primaryMemberCount + guestMemberCount,
      });
    }

    return workspaces;
  }

  /**
   * Create a new workspace and tenant for a user
   * This allows users who were invited to create their own workspace
   */
  async createOwnWorkspace(userId: string, tenantId: string, dto: { name: string; companyName?: string }) {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      include: {
        tenant: true,
        workspace: true,
      },
    });

    if (!user || user.tenantId !== tenantId) {
      throw new NotFoundException('User not found');
    }

    // Check if user already has their own tenant
    // If user is OWNER and the only user in the tenant, they own it
    const tenantUserCount = await this.db.user.count({
      where: { tenantId: user.tenantId },
    });

    const isOwnTenant = tenantUserCount === 1 && user.role === 'OWNER';

    if (isOwnTenant) {
      // User already owns their tenant, just create a new workspace in it
      const newWorkspace = await this.db.workspace.create({
        data: {
          tenantId: user.tenantId,
          name: dto.name,
          slug: this.generateSlug(dto.name),
          isDefault: false,
        },
      });

      // Create WorkspaceMember record
      await this.db.workspaceMember.create({
        data: {
          workspaceId: newWorkspace.id,
          userId: userId,
          role: 'OWNER',
          isPrimary: false, // Keep existing workspace as primary
        },
      });

      this.logger.log(`User ${userId} created new workspace ${newWorkspace.id} in their existing tenant`);

      return {
        success: true,
        workspace: {
          id: newWorkspace.id,
          name: newWorkspace.name,
          slug: newWorkspace.slug,
        },
        tenant: {
          id: user.tenant.id,
          name: user.tenant.name,
        },
      };
    }

    // User is in someone else's tenant (invited user), create new tenant and workspace
    const newTenant = await this.db.tenant.create({
      data: {
        name: dto.companyName || `${user.firstName || 'User'}'s Business`,
        slug: this.generateSlug(dto.companyName || user.email),
        plan: 'TRIAL',
        trialStartAt: new Date(),
        trialEndAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
      },
    });

    const newWorkspace = await this.db.workspace.create({
      data: {
        tenantId: newTenant.id,
        name: dto.name,
        slug: this.generateSlug(dto.name),
        isDefault: true,
      },
    });

    // Get the user's primary workspace membership before updating
    // Also check if user has any existing memberships (including guest ones)
    const existingMemberships = await this.db.workspaceMember.findMany({
      where: {
        userId: userId,
      },
    });

    type WorkspaceMembership = {
      id: string;
      workspaceId: string;
      userId: string;
      role: UserRole;
      isPrimary: boolean;
    };

    const primaryMembership = existingMemberships.find((m: WorkspaceMembership) => m.isPrimary === true);
    const guestMemberships = existingMemberships.filter((m: WorkspaceMembership) => m.isPrimary === false);

    this.logger.log(
      `User ${userId} creating new workspace. Existing memberships: ${existingMemberships.length} total, ${guestMemberships.length} guest`,
    );

    // Update user to new tenant and workspace, and make them OWNER
    await this.db.$transaction(async (tx) => {
      // CRITICAL FIX: Convert old primary membership to guest membership
      // This preserves the user's access to their original workspace (the one they were invited to)
      if (primaryMembership) {
        // Convert the old primary membership to a guest membership
        await tx.workspaceMember.update({
          where: { id: primaryMembership.id },
          data: {
            isPrimary: false, // Convert to guest membership
            // Keep the original workspaceId and role - don't change them
          },
        });
        this.logger.log(
          `Converted primary membership ${primaryMembership.id} to guest membership for workspace ${primaryMembership.workspaceId}`,
        );
      }

      // Create NEW primary membership for the new workspace
      await tx.workspaceMember.create({
        data: {
          workspaceId: newWorkspace.id,
          userId: userId,
          role: 'OWNER',
          isPrimary: true,
        },
      });

      // IMPORTANT: Guest memberships are preserved automatically
      // They're linked by userId, not tenantId, so they remain intact
      // We don't need to update or delete them

      // Update user's tenant and workspace
      await tx.user.update({
        where: { id: userId },
        data: {
          tenantId: newTenant.id,
          workspaceId: newWorkspace.id,
          role: 'OWNER', // They own their new workspace
        },
      });
    });

    // Verify guest memberships are still there after creating new workspace
    const remainingGuestMemberships = await this.db.workspaceMember.findMany({
      where: {
        userId: userId,
        isPrimary: false,
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    type GuestMembershipWithWorkspace = {
      id: string;
      workspaceId: string;
      userId: string;
      role: UserRole;
      isPrimary: boolean;
      workspace: {
        id: string;
        name: string;
      };
    };

    this.logger.log(
      `After creating new workspace, user ${userId} has ${remainingGuestMemberships.length} guest memberships: ${remainingGuestMemberships.map((m: GuestMembershipWithWorkspace) => m.workspace.name).join(', ')}`,
    );

    this.logger.log(`User ${userId} created new tenant ${newTenant.id} and workspace ${newWorkspace.id}`);

    return {
      success: true,
      workspace: {
        id: newWorkspace.id,
        name: newWorkspace.name,
        slug: newWorkspace.slug,
      },
      tenant: {
        id: newTenant.id,
        name: newTenant.name,
        plan: newTenant.plan,
        trialEndAt: newTenant.trialEndAt,
      },
    };
  }

  /**
   * Generate a URL-friendly slug from a string
   */
  private generateSlug(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
      .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
  }

  /**
   * Switch user's current workspace
   * Can switch to primary workspace or any guest workspace the user is a member of
   */
  async switchWorkspace(userId: string, tenantId: string, newWorkspaceId: string) {
    // Verify user exists
    const user = await this.db.user.findUnique({
      where: { id: userId },
      include: {
        workspace: true,
        workspaceMembers: {
          where: { workspaceId: newWorkspaceId },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Verify new workspace exists
    const workspace = await this.db.workspace.findUnique({
      where: { id: newWorkspaceId },
      include: {
        tenant: true,
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    // Check if user is already in this workspace as primary
    if (user.workspaceId === newWorkspaceId) {
      throw new BadRequestException('You are already in this workspace');
    }

    // Check if user has access to this workspace (primary or guest)
    const isPrimaryWorkspace = user.workspaceId === newWorkspaceId;
    
    type GuestMembership = {
      id: string;
      workspaceId: string;
      userId: string;
      role: UserRole;
      isPrimary: boolean;
      workspace: {
        id: string;
        tenantId: string;
      };
    };
    
    const guestMembership = user.workspaceMembers.find((m: GuestMembership) => m.workspaceId === newWorkspaceId);
    const isGuestMember = !!guestMembership;

    if (!isPrimaryWorkspace && !isGuestMember) {
      throw new ForbiddenException('You do not have access to this workspace');
    }

    // Get the role for this workspace
    let role = user.role; // Default to user's primary role
    if (isGuestMember && guestMembership) {
      role = guestMembership.role;
    }

    // For switching, we update the user's primary workspaceId
    // This allows them to "activate" a guest workspace as their current context
    // Note: This doesn't change their primary tenant, just the active workspace context
    await this.db.user.update({
      where: { id: userId },
      data: {
        workspaceId: newWorkspaceId,
        role: role, // Update role to match the workspace membership
      },
    });

    this.logger.log(`User ${userId} switched to workspace ${newWorkspaceId}`);

    return {
      success: true,
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
      },
      tenant: {
        id: workspace.tenant.id,
        name: workspace.tenant.name,
        plan: workspace.tenant.plan,
        trialEndAt: workspace.tenant.trialEndAt,
      },
      isGuest: isGuestMember && !isPrimaryWorkspace,
      isCrossTenant: workspace.tenantId !== user.tenantId,
    };
  }

  /**
   * Validate invitation token and check if user exists (public endpoint)
   */
  async validateInvitationToken(token: string) {
    const invitation = await this.db.workspaceInvitation.findFirst({
      where: {
        token,
        isAccepted: false,
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!invitation) {
      throw new BadRequestException('Invalid invitation token');
    }

    if (invitation.isExpired || new Date(invitation.tokenExpiry) < new Date()) {
      throw new BadRequestException('Invitation has expired');
    }

    // Check if user with this email exists
    const existingUser = await this.db.user.findFirst({
      where: {
        email: invitation.email.toLowerCase(),
      },
      select: {
        id: true,
        email: true,
      },
    });

    return {
      valid: true,
      email: invitation.email,
      workspace: invitation.workspace,
      userExists: !!existingUser,
      role: invitation.role,
    };
  }

  /**
   * Resend workspace invitation
   */
  async resendInvitation(workspaceId: string, tenantId: string, invitationId: string, inviterUserId: string) {
    const workspace = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const invitation = await this.db.workspaceInvitation.findFirst({
      where: {
        id: invitationId,
        workspaceId,
        isAccepted: false,
      },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found or already accepted');
    }

    // Check if invitation is expired
    if (invitation.tokenExpiry < new Date()) {
      // Generate new token and extend expiry
      const newToken = crypto.randomBytes(32).toString('hex');
      await this.db.workspaceInvitation.update({
        where: { id: invitationId },
        data: {
          token: newToken,
          tokenExpiry: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          isExpired: false,
        },
      });
      invitation.token = newToken;
    }

    // Check if user exists (can be in any tenant for cross-tenant invitations)
    const user = await this.db.user.findFirst({
      where: {
        email: invitation.email,
      },
    });

    // Send invitation email
    await this.sendInvitationEmail(
      invitation.email,
      workspace,
      invitation.token,
      !!user,
    );

    this.logger.log(`Invitation resent to ${invitation.email} for workspace ${workspaceId}`);

    return {
      success: true,
      message: 'Invitation resent successfully',
      invitation: {
        id: invitation.id,
        email: invitation.email,
      },
    };
  }

  /**
   * Accept workspace invitation for existing logged-in user
   */
  async acceptInvitation(tenantId: string, userId: string, dto: AcceptInvitationDto) {
    this.logger.log(`[acceptInvitation] User ${userId} (tenant ${tenantId}) attempting to accept invitation with token: ${dto.token?.substring(0, 10)}...`);
    
    // Find and validate invitation
    const invitation = await this.db.workspaceInvitation.findFirst({
      where: {
        token: dto.token,
        isAccepted: false,
        isExpired: false,
        tokenExpiry: { gt: new Date() },
      },
      include: {
        workspace: {
          include: {
            tenant: true,
          },
        },
      },
    });

    if (!invitation) {
      // Check if invitation exists but is already accepted or expired
      const existingInvitation = await this.db.workspaceInvitation.findFirst({
        where: { token: dto.token },
        select: { id: true, isAccepted: true, isExpired: true, tokenExpiry: true, email: true },
      });
      
      if (existingInvitation) {
        this.logger.warn(`[acceptInvitation] Invitation found but invalid - isAccepted: ${existingInvitation.isAccepted}, isExpired: ${existingInvitation.isExpired}, tokenExpiry: ${existingInvitation.tokenExpiry}, email: ${existingInvitation.email}`);
        if (existingInvitation.isAccepted) {
          throw new BadRequestException('This invitation has already been accepted');
        }
        if (existingInvitation.isExpired || new Date(existingInvitation.tokenExpiry) <= new Date()) {
          throw new BadRequestException('This invitation has expired');
        }
      }
      
      this.logger.error(`[acceptInvitation] No invitation found for token: ${dto.token?.substring(0, 10)}...`);
      throw new BadRequestException('Invalid or expired invitation token');
    }
    
    this.logger.log(`[acceptInvitation] Found invitation ${invitation.id} for email ${invitation.email}, workspace ${invitation.workspaceId}`);

    // Get the user
    const user = await this.db.user.findUnique({
      where: { id: userId },
      include: {
        tenant: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Verify email matches invitation
    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      this.logger.warn(`[acceptInvitation] Email mismatch - user email: ${user.email}, invitation email: ${invitation.email}`);
      throw new BadRequestException('Invitation email does not match your account email');
    }

    // Check if user is already a member of this workspace (primary or guest)
    const isPrimaryMember = user.workspaceId === invitation.workspaceId;
    const existingGuestMember = await this.db.workspaceMember.findFirst({
      where: {
        workspaceId: invitation.workspaceId,
        userId: userId,
      },
    });

    if (isPrimaryMember || existingGuestMember) {
      this.logger.warn(`[acceptInvitation] User ${userId} is already a member of workspace ${invitation.workspaceId} - isPrimary: ${isPrimaryMember}, hasGuestMembership: ${!!existingGuestMember}`);
      throw new BadRequestException('You are already a member of this workspace');
    }
    
    this.logger.log(`[acceptInvitation] Validation passed - proceeding to accept invitation ${invitation.id}`);

    // Determine if this is a cross-tenant invitation
    const isCrossTenant = invitation.workspace.tenantId !== user.tenantId;

    await this.db.$transaction(async (tx) => {
      if (isCrossTenant) {
        // Cross-tenant: Create guest membership (don't change primary workspace)
        await tx.workspaceMember.create({
          data: {
            workspaceId: invitation.workspaceId,
            userId: userId,
            role: invitation.role,
            isPrimary: false,
          },
        });
      } else {
        // Same tenant: Check if user wants to switch primary workspace or add as guest
        // For now, if same tenant, we'll add as guest member too (user can switch primary later)
        // This allows users to be in multiple workspaces within same tenant
        await tx.workspaceMember.create({
          data: {
            workspaceId: invitation.workspaceId,
            userId: userId,
            role: invitation.role,
            isPrimary: false,
          },
        });
      }

      // Mark invitation as accepted
      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: {
          isAccepted: true,
          acceptedAt: new Date(),
          acceptedBy: userId,
        },
      });
    });

    // Verify the invitation was actually updated
    const updatedInvitation = await this.db.workspaceInvitation.findUnique({
      where: { id: invitation.id },
      select: { id: true, isAccepted: true, acceptedAt: true, acceptedBy: true },
    });

    if (!updatedInvitation?.isAccepted) {
      this.logger.error(`Failed to mark invitation ${invitation.id} as accepted`);
      throw new BadRequestException('Failed to accept invitation. Please try again.');
    }

    // Verify the guest membership was created successfully
    const createdMembership = await this.db.workspaceMember.findFirst({
      where: {
        workspaceId: invitation.workspaceId,
        userId: userId,
        isPrimary: false,
      },
    });

    if (!createdMembership) {
      this.logger.error(`CRITICAL: Guest membership not found after creation for user ${userId} in workspace ${invitation.workspaceId}`);
      throw new BadRequestException('Failed to create workspace membership. Please try again.');
    }

    this.logger.log(`User ${userId} accepted invitation to workspace ${invitation.workspaceId} (cross-tenant: ${isCrossTenant}). Guest membership created: ${createdMembership.id}, role: ${createdMembership.role}`);

    // Return the invited workspace info (user keeps their primary tenant/workspace)
    return {
      success: true,
      message: 'Invitation accepted successfully',
      workspace: {
        id: invitation.workspace.id,
        name: invitation.workspace.name,
      },
      tenant: {
        id: invitation.workspace.tenant.id,
        name: invitation.workspace.tenant.name,
        plan: invitation.workspace.tenant.plan,
        trialEndAt: invitation.workspace.tenant.trialEndAt,
      },
      isGuest: true, // User is a guest member, not primary
      isCrossTenant,
      invitationWorkspaceId: invitation.workspaceId, // Include workspace ID for query invalidation
    };
  }

  /**
   * Update workspace member (role, active status)
   */
  async update(
    workspaceId: string,
    tenantId: string,
    memberId: string,
    currentUserId: string,
    dto: UpdateWorkspaceMemberDto,
  ) {
    const workspace = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const member = await this.db.user.findFirst({
      where: { 
        id: memberId,
        workspaceId,
        tenantId,
      },
    });

    if (!member) {
      throw new NotFoundException('Workspace member not found');
    }

    // Check permissions (only ADMIN/OWNER can update roles)
    const currentUser = await this.db.user.findUnique({
      where: { id: currentUserId },
    });

    if (!currentUser || (currentUser.role !== 'OWNER' && currentUser.role !== 'ADMIN')) {
      throw new ForbiddenException('Only admins can update workspace members');
    }

    // Prevent changing owner role unless transferring ownership
    if (dto.role && member.role === 'OWNER' && dto.role !== 'OWNER') {
      throw new BadRequestException('Cannot change owner role. Use transfer ownership instead.');
    }

    const updated = await this.db.user.update({
      where: { id: memberId },
      data: {
        ...(dto.role && { role: dto.role }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatar: true,
        role: true,
      },
    });

    this.logger.log(`Workspace member ${memberId} updated by ${currentUserId}`);

    return updated;
  }

  /**
   * Remove member from workspace (soft delete)
   */
  async remove(workspaceId: string, tenantId: string, memberId: string, currentUserId: string) {
    const workspace = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const member = await this.db.user.findFirst({
      where: { 
        id: memberId,
        workspaceId,
        tenantId,
      },
    });

    if (!member) {
      throw new NotFoundException('Workspace member not found');
    }

    // Check permissions
    const currentUser = await this.db.user.findUnique({
      where: { id: currentUserId },
    });

    if (!currentUser || (currentUser.role !== 'OWNER' && currentUser.role !== 'ADMIN')) {
      throw new ForbiddenException('Only admins can remove workspace members');
    }

    // Prevent removing owner
    if (member.role === 'OWNER') {
      throw new BadRequestException('Cannot remove workspace owner. Transfer ownership first.');
    }

    // Soft delete (set isActive to false)
    await this.db.user.update({
      where: { id: memberId },
      data: { isActive: false },
    });

    this.logger.log(`Workspace member ${memberId} removed by ${currentUserId}`);

    return { success: true };
  }

  /**
   * Transfer workspace ownership to another member
   */
  async transferOwnership(
    workspaceId: string,
    tenantId: string,
    currentOwnerId: string,
    dto: TransferOwnershipDto,
  ) {
    const workspace = await this.db.workspace.findFirst({
      where: { id: workspaceId, tenantId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    // Verify current user is owner
    const currentOwner = await this.db.user.findFirst({
      where: {
        id: currentOwnerId,
        workspaceId,
        tenantId,
        role: 'OWNER',
      },
    });

    if (!currentOwner) {
      throw new ForbiddenException('Only workspace owner can transfer ownership');
    }

    // Verify new owner exists and is in the same workspace
    const newOwner = await this.db.user.findFirst({
      where: {
        id: dto.newOwnerUserId,
        workspaceId,
        tenantId,
        isActive: true,
      },
    });

    if (!newOwner) {
      throw new NotFoundException('New owner must be an active member of this workspace');
    }

    if (newOwner.id === currentOwnerId) {
      throw new BadRequestException('Cannot transfer ownership to yourself');
    }

    // Transfer ownership in a transaction
    await this.db.$transaction(async (tx) => {
      // Demote current owner to ADMIN
      await tx.user.update({
        where: { id: currentOwnerId },
        data: { role: 'ADMIN' },
      });

      // Promote new owner
      await tx.user.update({
        where: { id: dto.newOwnerUserId },
        data: { role: 'OWNER' },
      });
    });

    this.logger.log(`Workspace ownership transferred from ${currentOwnerId} to ${dto.newOwnerUserId}`);

    return {
      success: true,
      message: 'Ownership transferred successfully',
      previousOwner: {
        id: currentOwner.id,
        email: currentOwner.email,
        role: 'ADMIN',
      },
      newOwner: {
        id: newOwner.id,
        email: newOwner.email,
        role: 'OWNER',
      },
    };
  }

  /**
   * Get workspace member by user ID
   */
  async findByUserId(workspaceId: string, userId: string) {
    return this.db.user.findFirst({
      where: {
        workspaceId,
        id: userId,
        isActive: true,
      },
    });
  }
}
