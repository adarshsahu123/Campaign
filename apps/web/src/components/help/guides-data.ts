export interface GuideStep {
  step: number;
  title: string;
  description: string;
}

export interface Guide {
  id: string;
  title: string;
  steps: GuideStep[];
  estimatedTime: string;
}

export const guides: Guide[] = [
  {
    id: 'first-campaign',
    title: 'Create Your First Campaign',
    steps: [
      { step: 1, title: 'Go to Campaigns', description: 'Click "Campaigns" in the sidebar' },
      { step: 2, title: 'Click Create', description: 'Click the "Create" button or "New Campaign"' },
      { step: 3, title: 'Choose Channel', description: 'Select Email, SMS, or WhatsApp' },
      { step: 4, title: 'Select Template', description: 'Choose a template or start blank' },
      { step: 5, title: 'Customize Content', description: 'Edit the template with your content' },
      { step: 6, title: 'Choose Recipients', description: 'Select contacts or segments' },
      { step: 7, title: 'Send or Schedule', description: 'Send immediately or schedule for later' },
    ],
    estimatedTime: '10 minutes',
  },
  {
    id: 'import-contacts',
    title: 'Import Contacts from CSV',
    steps: [
      { step: 1, title: 'Prepare Your CSV', description: 'Ensure your CSV has email addresses and headers' },
      { step: 2, title: 'Go to Contacts', description: 'Navigate to Contacts → Import' },
      { step: 3, title: 'Upload File', description: 'Click "Choose File" and select your CSV' },
      { step: 4, title: 'Map Fields', description: 'Match CSV columns to contact fields' },
      { step: 5, title: 'Review & Import', description: 'Review the preview and click "Import"' },
      { step: 6, title: 'Verify Import', description: 'Check your contacts list to confirm' },
    ],
    estimatedTime: '5 minutes',
  },
  {
    id: 'setup-authentication',
    title: 'Set Up Email Authentication',
    steps: [
      { step: 1, title: 'Go to Settings', description: 'Navigate to Settings → Email Authentication' },
      { step: 2, title: 'Add Domain', description: 'Enter your domain name' },
      { step: 3, title: 'Get DNS Records', description: 'Copy the SPF, DKIM, and DMARC records' },
      { step: 4, title: 'Add to DNS', description: 'Log in to your domain registrar and add the records' },
      { step: 5, title: 'Verify', description: 'Click "Verify" in VIZIQO (may take 24-48 hours)' },
    ],
    estimatedTime: '15 minutes',
  },
];







