import { Injectable } from '@nestjs/common';
import { LoggerService } from '@/common/logger/logger.service';

/**
 * Email Validation Result Types
 */
export enum ValidationSeverity {
  ERROR = 'error', // Blocking - campaign cannot be sent
  WARNING = 'warning', // Non-blocking - user should fix but can proceed
  INFO = 'info', // Informational - best practices
}

export interface ValidationIssue {
  severity: ValidationSeverity;
  code: string;
  message: string;
  field?: string;
  suggestion?: string;
}

export interface EmailValidationResult {
  isValid: boolean; // false if ANY errors exist
  hasWarnings: boolean;
  issues: ValidationIssue[];
  checkedAt: Date;
}

/**
 * Email Content Validation Service
 * 
 * Performs comprehensive validation checks on email campaigns:
 * - Content validation (empty, broken links, missing images)
 * - Spam detection (keywords, excessive links)
 * - Legal compliance (unsubscribe link)
 * - Best practices (alt text, plain text version)
 * 
 * @author VIZIQO Dev Team
 * @date 10 Dec 2025
 */
@Injectable()
export class EmailValidationService {
  private readonly logger: LoggerService;

  // Note: Keyword-based spam detection removed
  // Reason: Too subjective and high false positives for legitimate marketing
  // Better approach: Use professional spam checking services like:
  // - Mail-tester.com API (real spam score)
  // - SpamAssassin integration
  // - Focus on structural issues (broken links, missing unsubscribe, etc.)
  
  // Spam Score Triggers (objective structural indicators)
  // These are based on actual spam filter behavior, not subjective keywords
  private readonly SPAM_SCORE_FACTORS = {
    EXCESSIVE_CAPS_PERCENTAGE: 50, // > 50% caps in subject = +2 spam points
    EXCESSIVE_EXCLAMATION_MARKS: 2, // > 2 exclamation marks = +1 spam point
    EXCESSIVE_LINKS: 15, // > 15 links = +2 spam points
    NO_PLAIN_TEXT: true, // HTML only, no plain text = +1 spam point
    MISSING_UNSUBSCRIBE: true, // No unsubscribe link = +3 spam points
    SUSPICIOUS_TLD: ['.tk', '.ml', '.ga', '.cf'], // Suspicious domains = +2 points
  };

  // Maximum links before triggering warning
  private readonly MAX_LINKS = 15;

  // Timeout for link validation (milliseconds)
  private readonly LINK_CHECK_TIMEOUT = 5000;

  constructor() {
    this.logger = new LoggerService();
    this.logger.setContext('EmailValidationService');
  }

  /**
   * Main validation method - runs all checks
   */
  async validateEmail(data: {
    subject: string;
    content: {
      html?: string;
      blocks?: any[];
    };
    senderName?: string;
    senderEmail?: string;
  }): Promise<EmailValidationResult> {
    const issues: ValidationIssue[] = [];

    // Run all validation checks
    this.checkEmptyContent(data, issues);
    this.checkSubject(data.subject, issues);
    this.checkStructuralSpamIndicators(data, issues);
    this.checkUnsubscribeLink(data.content.html || '', issues);
    await this.checkLinks(data.content.html || '', issues);
    this.checkImages(data.content.html || '', issues);
    this.checkSenderInfo(data, issues);

    const hasErrors = issues.some((i) => i.severity === ValidationSeverity.ERROR);
    const hasWarnings = issues.some((i) => i.severity === ValidationSeverity.WARNING);

    const result: EmailValidationResult = {
      isValid: !hasErrors,
      hasWarnings,
      issues,
      checkedAt: new Date(),
    };

    this.logger.logWithMeta(
      'info',
      `Email validation complete: ${result.isValid ? 'PASS' : 'FAIL'}`,
      {
        isValid: result.isValid,
        errorCount: issues.filter((i) => i.severity === ValidationSeverity.ERROR).length,
        warningCount: issues.filter((i) => i.severity === ValidationSeverity.WARNING).length,
        infoCount: issues.filter((i) => i.severity === ValidationSeverity.INFO).length,
      },
    );

    return result;
  }

  /**
   * Check 1: Empty Content
   */
  private checkEmptyContent(
    data: { subject: string; content: { html?: string; blocks?: any[] } },
    issues: ValidationIssue[],
  ): void {
    const html = data.content.html || '';
    const blocks = data.content.blocks || [];

    // Strip HTML and check for actual text content
    const textContent = html.replace(/<[^>]*>/g, '').trim();

    if (!textContent || textContent.length < 10) {
      issues.push({
        severity: ValidationSeverity.ERROR,
        code: 'EMPTY_CONTENT',
        message: 'Email content is empty or too short',
        field: 'content',
        suggestion: 'Add meaningful content to your email (minimum 10 characters)',
      });
    }

    if (blocks.length === 0 && !html) {
      issues.push({
        severity: ValidationSeverity.ERROR,
        code: 'NO_CONTENT_BLOCKS',
        message: 'No content blocks found',
        field: 'content',
        suggestion: 'Add text, images, or buttons to your email',
      });
    }
  }

  /**
   * Check 2: Subject Line
   */
  private checkSubject(subject: string, issues: ValidationIssue[]): void {
    if (!subject || subject.trim().length === 0) {
      issues.push({
        severity: ValidationSeverity.ERROR,
        code: 'EMPTY_SUBJECT',
        message: 'Subject line is empty',
        field: 'subject',
        suggestion: 'Add a compelling subject line',
      });
      return;
    }

    if (subject.length < 5) {
      issues.push({
        severity: ValidationSeverity.WARNING,
        code: 'SHORT_SUBJECT',
        message: 'Subject line is very short',
        field: 'subject',
        suggestion: 'Use at least 5-10 characters for better engagement',
      });
    }

    if (subject.length > 100) {
      issues.push({
        severity: ValidationSeverity.WARNING,
        code: 'LONG_SUBJECT',
        message: 'Subject line is very long (may be truncated)',
        field: 'subject',
        suggestion: 'Keep subject lines under 60 characters for mobile',
      });
    }

    // Check for excessive caps
    const capsCount = (subject.match(/[A-Z]/g) || []).length;
    const capsPercentage = (capsCount / subject.length) * 100;

    if (capsPercentage > 50) {
      issues.push({
        severity: ValidationSeverity.WARNING,
        code: 'EXCESSIVE_CAPS',
        message: 'Subject line has too many capital letters',
        field: 'subject',
        suggestion: 'Avoid excessive capitals - may trigger spam filters',
      });
    }

    // Check for multiple exclamation marks
    if ((subject.match(/!/g) || []).length > 2) {
      issues.push({
        severity: ValidationSeverity.WARNING,
        code: 'EXCESSIVE_PUNCTUATION',
        message: 'Subject line has excessive exclamation marks',
        field: 'subject',
        suggestion: 'Use exclamation marks sparingly (max 1-2)',
      });
    }
  }

  /**
   * Check 3: Structural Spam Indicators
   * 
   * Note: We DO NOT do keyword-based spam detection because:
   * - Too subjective (what's spam vs legitimate marketing?)
   * - High false positives (e.g., "limited time" is valid for sales)
   * - Doesn't reflect actual spam filter behavior
   * 
   * Instead, we check for OBJECTIVE structural spam indicators
   * that are universally recognized by email providers (Gmail, Outlook, etc.)
   * 
   * For professional spam score checking, integrate with:
   * - Mail-tester.com API (real spam score 0-10)
   * - SpamAssassin (industry standard)
   * - GlockApps (inbox placement testing)
   */
  private checkStructuralSpamIndicators(
    data: { subject: string; content: { html?: string } },
    issues: ValidationIssue[],
  ): void {
    const subject = data.subject;
    const html = data.content.html || '';

    // 1. Check for suspicious domain TLDs in links
    const suspiciousTLDs = this.SPAM_SCORE_FACTORS.SUSPICIOUS_TLD;
    const linkRegex = /<a[^>]+href=["']([^"']+)["']/gi;
    let match;
    const foundSuspiciousDomains: string[] = [];

    while ((match = linkRegex.exec(html)) !== null) {
      const url = match[1];
      for (const tld of suspiciousTLDs) {
        if (url.includes(tld)) {
          foundSuspiciousDomains.push(url);
          break;
        }
      }
    }

    if (foundSuspiciousDomains.length > 0) {
      issues.push({
        severity: ValidationSeverity.WARNING,
        code: 'SUSPICIOUS_DOMAINS',
        message: `Links to suspicious domains detected (${suspiciousTLDs.join(', ')})`,
        field: 'content',
        suggestion: 'Suspicious domain TLDs may trigger spam filters. Use reputable domains.',
      });
    }

    // Note: Plain text version check removed - not implemented yet
    // TODO: Add plain text version support and validation
    
    // Note: Other spam indicators are checked elsewhere:
    // - Excessive caps → checkSubject()
    // - Excessive punctuation → checkSubject()
    // - Excessive links → checkLinks()
    // - Missing unsubscribe → checkUnsubscribeLink()
  }

  /**
   * Check 4: Unsubscribe Link
   */
  private checkUnsubscribeLink(html: string, issues: ValidationIssue[]): void {
    const hasUnsubscribeLink =
      html.includes('unsubscribe') ||
      html.includes('opt-out') ||
      html.includes('opt out') ||
      html.includes('manage preferences');

    if (!hasUnsubscribeLink) {
      issues.push({
        severity: ValidationSeverity.ERROR,
        code: 'MISSING_UNSUBSCRIBE',
        message: 'No unsubscribe link found',
        field: 'content',
        suggestion:
          'Add an unsubscribe link (required by law: CAN-SPAM, GDPR). System auto-injects one, but explicit link is better.',
      });
    }
  }

  /**
   * Check 5: Link Validation (Check if URLs are reachable)
   */
  private async checkLinks(html: string, issues: ValidationIssue[]): Promise<void> {
    // Extract all links from HTML
    const linkRegex = /<a[^>]+href=["']([^"']+)["']/gi;
    const links: string[] = [];
    let match;

    while ((match = linkRegex.exec(html)) !== null) {
      const url = match[1];
      // Skip mailto:, tel:, and anchor links
      if (!url.startsWith('mailto:') && !url.startsWith('tel:') && !url.startsWith('#')) {
        links.push(url);
      }
    }

    // Check link count
    if (links.length > this.MAX_LINKS) {
      issues.push({
        severity: ValidationSeverity.WARNING,
        code: 'EXCESSIVE_LINKS',
        message: `Too many links (${links.length} found, recommended max: ${this.MAX_LINKS})`,
        field: 'content',
        suggestion: 'Reduce number of links to improve spam score',
      });
    }

    if (links.length === 0) {
      issues.push({
        severity: ValidationSeverity.INFO,
        code: 'NO_LINKS',
        message: 'No links found in email',
        field: 'content',
        suggestion: 'Consider adding a call-to-action link',
      });
      return;
    }

    // Check if links are valid URLs (syntax check only, no HTTP requests)
    const brokenLinks: string[] = [];

    for (const link of links) {
      try {
        new URL(link);
      } catch {
        brokenLinks.push(link);
      }
    }

    if (brokenLinks.length > 0) {
      issues.push({
        severity: ValidationSeverity.ERROR,
        code: 'INVALID_URLS',
        message: `${brokenLinks.length} invalid URL(s) found`,
        field: 'content',
        suggestion: `Check these URLs: ${brokenLinks.slice(0, 3).join(', ')}${brokenLinks.length > 3 ? '...' : ''}`,
      });
    }

    // Note: We're doing SYNTAX validation only (not checking if URLs are actually reachable)
    // Reason: HEAD requests to validate URLs can be slow and unreliable
    // Better approach: Track click events and mark broken links post-send
    this.logger.logWithMeta(
      'debug',
      `Link validation complete: ${links.length} links checked`,
      {
        totalLinks: links.length,
        brokenLinks: brokenLinks.length,
      },
    );
  }

  /**
   * Check 6: Image Validation
   */
  private checkImages(html: string, issues: ValidationIssue[]): void {
    // Extract all images
    const imgRegex = /<img[^>]+>/gi;
    const images = html.match(imgRegex) || [];

    if (images.length === 0) {
      issues.push({
        severity: ValidationSeverity.INFO,
        code: 'NO_IMAGES',
        message: 'No images found in email',
        field: 'content',
        suggestion: 'Consider adding images to make email more engaging',
      });
      return;
    }

    // Check for missing alt text
    const imagesWithoutAlt: number[] = [];

    images.forEach((img, index) => {
      if (!img.includes('alt=')) {
        imagesWithoutAlt.push(index + 1);
      }
    });

    if (imagesWithoutAlt.length > 0) {
      issues.push({
        severity: ValidationSeverity.WARNING,
        code: 'MISSING_ALT_TEXT',
        message: `${imagesWithoutAlt.length} image(s) missing alt text`,
        field: 'content',
        suggestion: 'Add alt text to all images for accessibility and better email client support',
      });
    }

    // Check for broken image URLs (syntax only)
    const brokenImageUrls: string[] = [];

    images.forEach((img) => {
      const srcMatch = img.match(/src=["']([^"']+)["']/);
      if (srcMatch) {
        const src = srcMatch[1];
        try {
          new URL(src);
        } catch {
          brokenImageUrls.push(src);
        }
      }
    });

    if (brokenImageUrls.length > 0) {
      issues.push({
        severity: ValidationSeverity.ERROR,
        code: 'INVALID_IMAGE_URLS',
        message: `${brokenImageUrls.length} invalid image URL(s) found`,
        field: 'content',
        suggestion: 'Check image URLs are valid and accessible',
      });
    }

    this.logger.logWithMeta(
      'debug',
      `Image validation complete: ${images.length} images checked`,
      {
        totalImages: images.length,
        missingAlt: imagesWithoutAlt.length,
        brokenUrls: brokenImageUrls.length,
      },
    );
  }

  /**
   * Check 7: Sender Information
   */
  private checkSenderInfo(
    data: { senderName?: string; senderEmail?: string },
    issues: ValidationIssue[],
  ): void {
    if (!data.senderName || data.senderName.trim().length === 0) {
      issues.push({
        severity: ValidationSeverity.WARNING,
        code: 'MISSING_SENDER_NAME',
        message: 'Sender name is missing',
        field: 'senderName',
        suggestion: 'Add a sender name for better trust and open rates',
      });
    }

    if (!data.senderEmail || data.senderEmail.trim().length === 0) {
      issues.push({
        severity: ValidationSeverity.WARNING,
        code: 'MISSING_SENDER_EMAIL',
        message: 'Sender email is missing',
        field: 'senderEmail',
        suggestion: 'Configure sender email in campaign settings',
      });
    }
  }

  /**
   * Quick validation (for UI feedback)
   * Skips expensive checks like link validation
   */
  async quickValidate(data: {
    subject: string;
    content: {
      html?: string;
      blocks?: any[];
    };
  }): Promise<Pick<EmailValidationResult, 'isValid' | 'issues'>> {
    const issues: ValidationIssue[] = [];

    this.checkEmptyContent(data, issues);
    this.checkSubject(data.subject, issues);
    this.checkUnsubscribeLink(data.content.html || '', issues);

    const hasErrors = issues.some((i) => i.severity === ValidationSeverity.ERROR);

    return {
      isValid: !hasErrors,
      issues: issues.filter((i) => i.severity === ValidationSeverity.ERROR),
    };
  }
}

