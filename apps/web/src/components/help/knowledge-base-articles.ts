import { Lightbulb, Mail, Users, Settings, LayoutTemplate, BarChart3 } from 'lucide-react';

export interface ArticleSection {
  title: string;
  content?: string;
  type?: 'ordered' | 'unordered';
  items?: string[];
}

export interface KnowledgeBaseArticle {
  id: string;
  title: string;
  category: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  sections: ArticleSection[];
}

export const knowledgeBaseArticles: KnowledgeBaseArticle[] = [
  {
    id: 'getting-started',
    title: 'Getting Started with VIZIQO',
    category: 'Basics',
    description: 'Learn the fundamentals of using VIZIQO for your marketing campaigns',
    icon: Lightbulb,
    sections: [
      {
        title: 'Welcome to VIZIQO!',
        content: 'VIZIQO is a powerful marketing automation platform that helps you create, manage, and optimize your email, SMS, and WhatsApp campaigns.',
      },
      {
        title: 'Quick Start Steps',
        type: 'ordered',
        items: [
          'Set up your email authentication (SPF, DKIM, DMARC) in Settings → Email Authentication',
          'Import your contacts or create segments',
          'Create your first campaign using our template library',
          'Track performance with analytics',
        ],
      },
      {
        title: 'Key Features',
        type: 'unordered',
        items: [
          'Multi-channel campaigns (Email, SMS, WhatsApp)',
          'Contact management and segmentation',
          'Template library with drag-and-drop editor',
          'Real-time analytics and reporting',
          'Automation workflows',
        ],
      },
    ],
  },
  {
    id: 'email-campaigns',
    title: 'Creating Email Campaigns',
    category: 'Campaigns',
    description: 'Step-by-step guide to creating effective email campaigns',
    icon: Mail,
    sections: [
      {
        title: 'Creating Your First Email Campaign',
        content: 'Email campaigns are one of the most effective ways to reach your audience. Here\'s how to create one:',
      },
      {
        title: 'Step 1: Navigate to Campaigns',
        content: 'Click on "Campaigns" in the sidebar, then select "Email" or click "Create" → "Email Campaign".',
      },
      {
        title: 'Step 2: Choose a Template',
        content: 'Select from our pre-built templates or start with a blank template. You can customize colors, fonts, and layout.',
      },
      {
        title: 'Step 3: Design Your Email',
        content: 'Use our drag-and-drop editor to add content blocks, images, buttons, and more. Personalize with merge tags like {{firstName}}.',
      },
      {
        title: 'Step 4: Select Recipients',
        content: 'Choose your target audience - all contacts, a specific segment, or import a custom list.',
      },
      {
        title: 'Step 5: Schedule or Send',
        content: 'Send immediately or schedule for later. You can also set up A/B tests to optimize performance.',
      },
      {
        title: 'Best Practices',
        type: 'unordered',
        items: [
          'Write compelling subject lines (keep them under 50 characters)',
          'Use personalization to increase engagement',
          'Include clear call-to-action buttons',
          'Test on multiple devices before sending',
          'Monitor open and click rates after sending',
        ],
      },
    ],
  },
  {
    id: 'contact-management',
    title: 'Managing Contacts',
    category: 'Contacts',
    description: 'How to import, organize, and segment your contacts',
    icon: Users,
    sections: [
      {
        title: 'Contact Management',
        content: 'Effective contact management is crucial for successful campaigns. Here\'s everything you need to know:',
      },
      {
        title: 'Importing Contacts',
        content: 'Go to Contacts → Import to upload a CSV file. Make sure your file includes:',
        type: 'unordered',
        items: [
          'Email address (required)',
          'First name and last name',
          'Phone number (for SMS/WhatsApp)',
          'Custom fields (tags, preferences, etc.)',
        ],
      },
      {
        title: 'Creating Segments',
        content: 'Segments help you target specific groups of contacts:',
        type: 'unordered',
        items: [
          'Go to Segments → New Segment',
          'Set conditions (e.g., "Tag equals VIP" or "Last campaign opened")',
          'Save and use in your campaigns',
        ],
      },
      {
        title: 'Contact Tags',
        content: 'Use tags to organize contacts by interest, behavior, or any custom criteria. Tags make segmentation easier.',
      },
      {
        title: 'Best Practices',
        type: 'unordered',
        items: [
          'Keep your contact list clean and up-to-date',
          'Respect unsubscribe requests',
          'Segment based on engagement levels',
          'Regularly clean duplicate contacts',
        ],
      },
    ],
  },
  {
    id: 'email-authentication',
    title: 'Email Authentication Setup',
    category: 'Settings',
    description: 'Configure SPF, DKIM, and DMARC for better deliverability',
    icon: Settings,
    sections: [
      {
        title: 'Email Authentication Setup',
        content: 'Proper email authentication is critical for deliverability. It prevents your emails from being marked as spam.',
      },
      {
        title: 'What is Email Authentication?',
        content: 'Email authentication uses three main protocols:',
        type: 'unordered',
        items: [
          'SPF (Sender Policy Framework): Verifies that emails come from authorized servers',
          'DKIM (DomainKeys Identified Mail): Adds a digital signature to verify email authenticity',
          'DMARC (Domain-based Message Authentication): Policy framework that uses SPF and DKIM',
        ],
      },
      {
        title: 'Setup Steps',
        type: 'ordered',
        items: [
          'Go to Settings → Email Authentication',
          'Add your domain',
          'Copy the DNS records provided',
          'Add them to your domain\'s DNS settings',
          'Wait for verification (usually 24-48 hours)',
        ],
      },
      {
        title: 'Why It Matters',
        type: 'unordered',
        items: [
          'Improves email deliverability',
          'Protects your domain reputation',
          'Prevents email spoofing',
          'Builds trust with email providers',
        ],
      },
    ],
  },
  {
    id: 'templates',
    title: 'Using Templates',
    category: 'Templates',
    description: 'Create and customize email templates',
    icon: LayoutTemplate,
    sections: [
      {
        title: 'Email Templates',
        content: 'Templates save time and ensure consistency across your campaigns.',
      },
      {
        title: 'Using Pre-built Templates',
        content: 'Browse our template library and choose from:',
        type: 'unordered',
        items: [
          'Newsletter templates',
          'Promotional emails',
          'Welcome series',
          'Transactional emails',
          'And more!',
        ],
      },
      {
        title: 'Customizing Templates',
        content: 'All templates are fully customizable:',
        type: 'unordered',
        items: [
          'Change colors and fonts',
          'Add or remove sections',
          'Add your branding',
          'Save as your own template',
        ],
      },
      {
        title: 'Creating Custom Templates',
        content: 'Start from scratch or duplicate an existing template to create your own branded templates.',
      },
    ],
  },
  {
    id: 'analytics',
    title: 'Understanding Analytics',
    category: 'Analytics',
    description: 'Track and analyze your campaign performance',
    icon: BarChart3,
    sections: [
      {
        title: 'Campaign Analytics',
        content: 'Analytics help you understand what\'s working and what needs improvement.',
      },
      {
        title: 'Key Metrics',
        type: 'unordered',
        items: [
          'Open Rate: Percentage of recipients who opened your email',
          'Click Rate: Percentage who clicked links in your email',
          'Bounce Rate: Percentage of emails that couldn\'t be delivered',
          'Unsubscribe Rate: Percentage who opted out',
        ],
      },
      {
        title: 'Viewing Analytics',
        content: 'Go to Analytics or click on any campaign to see detailed performance metrics.',
      },
      {
        title: 'Improving Performance',
        type: 'unordered',
        items: [
          'Test different subject lines',
          'Optimize send times',
          'Segment your audience',
          'Personalize content',
          'Clean your contact list',
        ],
      },
    ],
  },
];



