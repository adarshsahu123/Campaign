import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@/common/database/database.service';
import { randomBytes, createHash } from 'crypto';
import { Contact, Workspace } from '@viziqo/database';

export interface UnsubscribeOptions {
  reason?: string;
  source?: 'one-click' | 'preference-center' | 'manual' | 'complaint';
  channel?: 'email' | 'sms' | 'whatsapp';
}

export interface PreferenceUpdate {
  marketing?: boolean;
  transactional?: boolean;
  newsletter?: boolean;
  promotional?: boolean;
}

export interface UnsubscribeResult {
  success: boolean;
  message: string;
  contact: Contact;
}

export interface PreferencesResult {
  success: boolean;
  contact: {
    id: string;
    email: string | null;
    firstName: string | null;
    lastName: string | null;
    consentEmail: boolean;
    consentSMS: boolean;
    consentWA: boolean;
    emailPreferences: any;
    smsPreferences: any;
    waPreferences: any;
    status: string;
    unsubscribedAt: Date | null;
  };
}

export interface PreferenceUpdateResult {
  success: boolean;
  message: string;
  contact: Contact;
  preferences: Record<string, boolean>;
}

export interface ContactWithWorkspace {
  id: string;
  workspace: {
    id: string;
    name: string;
  };
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  status: string;
  consentEmail: boolean;
  consentSMS: boolean;
  consentWA: boolean;
  unsubscribedAt: Date | null;
}

@Injectable()
export class UnsubscribeService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * Generate a secure unsubscribe token for a contact
   * Token format: {contactId}.{randomHash}
   */
  async generateUnsubscribeToken(contactId: string): Promise<string> {
    // Generate a random 32-byte token
    const randomToken = randomBytes(32).toString('hex');
    
    // Create a hash combining contactId and random token
    const hash = createHash('sha256')
      .update(`${contactId}-${randomToken}-${process.env.JWT_SECRET || 'default-secret'}`)
      .digest('hex');
    
    // Store the token in database
    await this.db.contact.update({
      where: { id: contactId },
      data: { unsubscribeToken: hash },
    });

    return hash;
  }

  /**
   * Validate an unsubscribe token and return the contact
   */
  async validateUnsubscribeToken(token: string): Promise<ContactWithWorkspace> {
    const contact = await this.db.contact.findUnique({
      where: { unsubscribeToken: token },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!contact) {
      throw new NotFoundException('Invalid or expired unsubscribe token');
    }

    return contact as ContactWithWorkspace;
  }

  /**
   * Unsubscribe a contact (global unsubscribe from all channels)
   */
  async unsubscribe(contactId: string, options: UnsubscribeOptions = {}): Promise<UnsubscribeResult> {
    const contact = await this.db.contact.findUnique({
      where: { id: contactId },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    // If already unsubscribed, return success
    if (contact.unsubscribedAt) {
      return {
        success: true,
        message: 'Contact is already unsubscribed',
        contact,
      };
    }

    // Update contact status
    const updatedContact = await this.db.contact.update({
      where: { id: contactId },
      data: {
        status: 'UNSUBSCRIBED',
        unsubscribedAt: new Date(),
        unsubscribeReason: options.reason || 'User requested unsubscribe',
        unsubscribeSource: options.source || 'one-click',
        consentEmail: false,
        consentSMS: false,
        consentWA: false,
      },
    });

    return {
      success: true,
      message: 'Successfully unsubscribed',
      contact: updatedContact,
    };
  }

  /**
   * Unsubscribe from specific channel
   */
  async unsubscribeChannel(
    contactId: string,
    channel: 'email' | 'sms' | 'whatsapp',
    options: UnsubscribeOptions = {},
  ): Promise<UnsubscribeResult> {
    const contact = await this.db.contact.findUnique({
      where: { id: contactId },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    // Update channel-specific consent
    const updateData: any = {};
    
    if (channel === 'email') {
      updateData.consentEmail = false;
    } else if (channel === 'sms') {
      updateData.consentSMS = false;
    } else if (channel === 'whatsapp') {
      updateData.consentWA = false;
    }

    // Check if all channels are now unsubscribed
    const allUnsubscribed =
      (channel === 'email' || !contact.consentEmail) &&
      (channel === 'sms' || !contact.consentSMS) &&
      (channel === 'whatsapp' || !contact.consentWA);

    if (allUnsubscribed) {
      updateData.status = 'UNSUBSCRIBED';
      updateData.unsubscribedAt = new Date();
      updateData.unsubscribeReason = options.reason || `Unsubscribed from all channels`;
      updateData.unsubscribeSource = options.source || 'preference-center';
    }

    const updatedContact = await this.db.contact.update({
      where: { id: contactId },
      data: updateData,
    });

    return {
      success: true,
      message: `Successfully unsubscribed from ${channel}`,
      contact: updatedContact,
    };
  }

  /**
   * Resubscribe a contact
   */
  async resubscribe(contactId: string, channels: string[] = ['email']): Promise<UnsubscribeResult> {
    const contact = await this.db.contact.findUnique({
      where: { id: contactId },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    // Update contact status
    const updateData: any = {
      status: 'ACTIVE',
      unsubscribedAt: null,
      unsubscribeReason: null,
      unsubscribeSource: null,
    };

    // Resubscribe to specified channels
    if (channels.includes('email')) {
      updateData.consentEmail = true;
    }
    if (channels.includes('sms')) {
      updateData.consentSMS = true;
    }
    if (channels.includes('whatsapp')) {
      updateData.consentWA = true;
    }

    const updatedContact = await this.db.contact.update({
      where: { id: contactId },
      data: updateData,
    });

    return {
      success: true,
      message: 'Successfully resubscribed',
      contact: updatedContact,
    };
  }

  /**
   * Update email preferences (granular control)
   */
  async updateEmailPreferences(contactId: string, preferences: PreferenceUpdate): Promise<PreferenceUpdateResult> {
    const contact = await this.db.contact.findUnique({
      where: { id: contactId },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    // Merge with existing preferences
    const currentPreferences = (contact.emailPreferences as any) || {};
    const updatedPreferences = { ...currentPreferences, ...preferences };

    // Check if all preferences are false (full unsubscribe)
    const allDisabled = Object.values(updatedPreferences).every((val) => val === false);

    const updateData: any = {
      emailPreferences: updatedPreferences,
    };

    if (allDisabled) {
      updateData.consentEmail = false;
      updateData.status = 'UNSUBSCRIBED';
      updateData.unsubscribedAt = new Date();
      updateData.unsubscribeReason = 'Disabled all email preferences';
      updateData.unsubscribeSource = 'preference-center';
    } else {
      updateData.consentEmail = true;
    }

    const updatedContact = await this.db.contact.update({
      where: { id: contactId },
      data: updateData,
    });

    return {
      success: true,
      message: 'Email preferences updated',
      contact: updatedContact,
      preferences: updatedPreferences,
    };
  }

  /**
   * Get contact preferences
   */
  async getPreferences(contactId: string): Promise<PreferencesResult> {
    const contact = await this.db.contact.findUnique({
      where: { id: contactId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        consentEmail: true,
        consentSMS: true,
        consentWA: true,
        emailPreferences: true,
        smsPreferences: true,
        waPreferences: true,
        status: true,
        unsubscribedAt: true,
      },
    });

    if (!contact) {
      throw new NotFoundException('Contact not found');
    }

    return {
      success: true,
      contact: {
        ...contact,
        emailPreferences: (contact.emailPreferences as any) || {
          marketing: true,
          transactional: true,
          newsletter: true,
          promotional: true,
        },
        smsPreferences: (contact.smsPreferences as any) || {
          marketing: true,
          transactional: true,
        },
        waPreferences: (contact.waPreferences as any) || {
          marketing: true,
          transactional: true,
        },
      },
    };
  }

  /**
   * Check if contact can receive messages on a specific channel
   */
  async canReceive(
    contactId: string,
    channel: 'email' | 'sms' | 'whatsapp',
    category: 'marketing' | 'transactional' | 'newsletter' | 'promotional' = 'marketing',
  ): Promise<boolean> {
    const contact = await this.db.contact.findUnique({
      where: { id: contactId },
    });

    if (!contact) {
      return false;
    }

    // Check global unsubscribe
    if (contact.status === 'UNSUBSCRIBED' || contact.unsubscribedAt) {
      return false;
    }

    // Check channel consent
    if (channel === 'email' && !contact.consentEmail) {
      return false;
    }
    if (channel === 'sms' && !contact.consentSMS) {
      return false;
    }
    if (channel === 'whatsapp' && !contact.consentWA) {
      return false;
    }

    // Check granular preferences
    let preferences: any = {};
    if (channel === 'email') {
      preferences = (contact.emailPreferences as any) || {};
    } else if (channel === 'sms') {
      preferences = (contact.smsPreferences as any) || {};
    } else if (channel === 'whatsapp') {
      preferences = (contact.waPreferences as any) || {};
    }

    // If preference exists and is explicitly false, return false
    if (preferences[category] === false) {
      return false;
    }

    // Default to true if no explicit preference
    return true;
  }
}

