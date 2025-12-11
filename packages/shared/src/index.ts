/**
 * Email Block Types and Interfaces
 * Shared between frontend email builder and backend email generation
 */

export type EmailBlockType = 'text' | 'image' | 'button' | 'divider' | 'spacer';

export interface EmailBlock {
  id: string;
  type: EmailBlockType;
  content: {
    // Text blocks
    text?: string;
    
    // Image blocks
    imageUrl?: string;
    imageAlt?: string;
    
    // Button blocks
    buttonText?: string;
    buttonUrl?: string;
    buttonColor?: string;
    textColor?: string;
    
    // Common properties
    align?: 'left' | 'center' | 'right';
    
    // Spacer blocks
    height?: string | number;
    
    // Allow additional properties for extensibility
    [key: string]: unknown;
  };
}

export interface EmailContent {
  html: string;
  blocks: EmailBlock[];
}

export interface EmailGenerationOptions {
  /**
   * Maximum width of the email container
   * @default '600px'
   */
  maxWidth?: string;
  
  /**
   * Background color of the email container
   * @default '#ffffff'
   */
  backgroundColor?: string;
  
  /**
   * Background color of the email body
   * @default '#f5f5f5'
   */
  bodyBackgroundColor?: string;
  
  /**
   * Font family for the email
   * @default 'Arial, sans-serif'
   */
  fontFamily?: string;
  
  /**
   * Default padding for blocks
   * @default '20px'
   */
  blockPadding?: string;
  
  /**
   * Include inline styles (for better email client compatibility)
   * @default true
   */
  inlineStyles?: boolean;
}


// ===========================================
// EMAIL HTML GENERATION
// ===========================================

/**
 * Email HTML Generator
 * 
 * Generates email HTML from EmailBlocks
 * Used by:
 * - Backend (campaigns.service.ts) - for sending emails
 * - Frontend (email-builder-v3.tsx) - for preview
 * - Frontend (campaign/new page) - for test emails
 * 
 * DRY Principle: One source of truth for HTML generation
 */

/**
 * Default email generation options
 */
const DEFAULT_OPTIONS: Required<EmailGenerationOptions> = {
  maxWidth: '600px',
  backgroundColor: '#ffffff',
  bodyBackgroundColor: '#f5f5f5',
  fontFamily: 'Arial, sans-serif',
  blockPadding: '20px',
  inlineStyles: true,
};

/**
 * Generate complete email HTML from blocks
 * 
 * @param blocks - Array of email blocks
 * @param options - Generation options
 * @returns Complete email HTML string
 * 
 * @example
 * ```typescript
 * const html = generateEmailHtml([
 *   { id: '1', type: 'text', content: { text: 'Hello!' } },
 *   { id: '2', type: 'button', content: { buttonText: 'Click', buttonUrl: 'https://...' } }
 * ]);
 * ```
 */
export function generateEmailHtml(
  blocks: EmailBlock[],
  options: EmailGenerationOptions = {},
): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  let html = generateEmailHeader(opts);
  
  html += `  <div class="email-container">\n`;
  
  blocks.forEach((block) => {
    html += generateBlockHtml(block, opts);
  });
  
  html += `  </div>\n`;
  html += generateEmailFooter();
  
  return html;
}

/**
 * Generate email header with styles
 */
function generateEmailHeader(options: Required<EmailGenerationOptions>): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: ${options.fontFamily};
      background-color: ${options.bodyBackgroundColor};
    }
    .email-container {
      max-width: ${options.maxWidth};
      margin: 0 auto;
      background-color: ${options.backgroundColor};
    }
    .block {
      padding: ${options.blockPadding};
    }
    .text-left { text-align: left; }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    img {
      max-width: 100%;
      height: auto;
    }
    .button {
      display: inline-block;
      padding: 12px 24px;
      text-decoration: none;
      border-radius: 4px;
      font-weight: bold;
    }
    .divider {
      border: 0;
      border-top: 1px solid #e0e0e0;
      margin: 0;
    }
  </style>
</head>
<body>
`;
}

/**
 * Generate email footer
 */
function generateEmailFooter(): string {
  return `</body>
</html>`;
}

/**
 * Generate HTML for a single block
 */
function generateBlockHtml(
  block: EmailBlock,
  options: Required<EmailGenerationOptions>,
): string {
  const align = block.content.align || 'left';
  let html = `    <div class="block text-${align}">\n`;
  
  switch (block.type) {
    case 'text':
      html += generateTextBlockHtml(block);
      break;
    case 'image':
      html += generateImageBlockHtml(block);
      break;
    case 'button':
      html += generateButtonBlockHtml(block);
      break;
    case 'divider':
      html += generateDividerBlockHtml();
      break;
    case 'spacer':
      html += generateSpacerBlockHtml(block);
      break;
    default:
      // Unknown block type - skip
      console.warn(`Unknown block type: ${block.type}`);
  }
  
  html += `    </div>\n`;
  return html;
}

/**
 * Generate text block HTML
 */
function generateTextBlockHtml(block: EmailBlock): string {
  const text = block.content.text || '';
  return `      <p style="margin: 0; line-height: 1.6;">${text}</p>\n`;
}

/**
 * Generate image block HTML
 */
function generateImageBlockHtml(block: EmailBlock): string {
  if (!block.content.imageUrl) {
    return '';
  }
  
  const imageUrl = block.content.imageUrl;
  const imageAlt = block.content.imageAlt || 'Image';
  
  return `      <img src="${imageUrl}" alt="${imageAlt}" style="max-width: 100%; height: auto;" />\n`;
}

/**
 * Generate button block HTML
 */
function generateButtonBlockHtml(block: EmailBlock): string {
  const buttonText = block.content.buttonText || 'Click here';
  // Handle empty string explicitly
  let buttonUrl = block.content.buttonUrl?.trim() || '#';
  const buttonColor = block.content.buttonColor || '#007bff';
  const textColor = block.content.textColor || '#ffffff';
  
  // Ensure URL is absolute for proper tracking
  if (buttonUrl !== '#' && !buttonUrl.startsWith('http://') && !buttonUrl.startsWith('https://')) {
    buttonUrl = 'https://' + buttonUrl;
  }
  
  // Use table-based button for better email client compatibility and click tracking
  return `      <table cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
        <tr>
          <td style="border-radius: 4px; background-color: ${buttonColor};">
            <a href="${buttonUrl}" target="_blank" style="display: inline-block; padding: 12px 24px; font-weight: bold; color: ${textColor}; text-decoration: none; border-radius: 4px;">${buttonText}</a>
          </td>
        </tr>
      </table>\n`;
}

/**
 * Generate divider block HTML
 */
function generateDividerBlockHtml(): string {
  return `      <hr class="divider" />\n`;
}

/**
 * Generate spacer block HTML
 */
function generateSpacerBlockHtml(block: EmailBlock): string {
  const heightValue = block.content.height || '20px';
  // Convert to string if it's a number
  const heightStr = String(heightValue);
  // Ensure 'px' is only added if not already present
  const height = heightStr.includes('px') ? heightStr : `${heightStr}px`;
  
  return `      <div style="height: ${height};"></div>\n`;
}

/**
 * Sanitize HTML content (basic XSS prevention)
 * 
 * Note: For production, consider using a library like DOMPurify
 */
export function sanitizeHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '');
}

/**
 * Validate email blocks structure
 * 
 * @returns Array of validation errors (empty if valid)
 */
export function validateEmailBlocks(blocks: EmailBlock[]): string[] {
  const errors: string[] = [];
  
  if (!Array.isArray(blocks)) {
    errors.push('Blocks must be an array');
    return errors;
  }
  
  blocks.forEach((block, index) => {
    if (!block.id) {
      errors.push(`Block at index ${index} is missing 'id'`);
    }
    
    if (!block.type) {
      errors.push(`Block at index ${index} is missing 'type'`);
    }
    
    if (!block.content || typeof block.content !== 'object') {
      errors.push(`Block at index ${index} is missing 'content' object`);
    }
    
    // Type-specific validation
    if (block.type === 'text' && !block.content.text) {
      errors.push(`Text block at index ${index} is missing 'text' content`);
    }
    
    if (block.type === 'image' && !block.content.imageUrl) {
      errors.push(`Image block at index ${index} is missing 'imageUrl'`);
    }
    
    if (block.type === 'button') {
      if (!block.content.buttonText) {
        errors.push(`Button block at index ${index} is missing 'buttonText'`);
      }
      if (!block.content.buttonUrl) {
        errors.push(`Button block at index ${index} is missing 'buttonUrl'`);
      }
    }
  });
  
  return errors;
}

/**
 * Extract plain text from email blocks (for email clients that don't support HTML)
 */
export function extractPlainText(blocks: EmailBlock[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case 'text':
          return block.content.text || '';
        case 'button':
          return `${block.content.buttonText || 'Click here'}: ${block.content.buttonUrl || ''}`;
        case 'divider':
          return '---';
        case 'spacer':
          return '\n';
        default:
          return '';
      }
    })
    .filter((text) => text.length > 0)
    .join('\n\n');
}

