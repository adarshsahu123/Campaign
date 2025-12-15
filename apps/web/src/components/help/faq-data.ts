export interface FAQ {
  question: string;
  answer: string;
}

export interface FAQCategory {
  category: string;
  questions: FAQ[];
}

export const faqData: FAQCategory[] = [
  {
    category: 'Getting Started',
    questions: [
      {
        question: 'How do I create my first campaign?',
        answer: 'Navigate to Campaigns → Create, choose your channel (Email, SMS, or WhatsApp), select a template, customize it, choose your recipients, and send or schedule.',
      },
      {
        question: 'How do I import contacts?',
        answer: 'Go to Contacts → Import, upload a CSV file with email addresses and other fields. Make sure your CSV includes headers and required fields.',
      },
      {
        question: 'What is email authentication and why do I need it?',
        answer: 'Email authentication (SPF, DKIM, DMARC) verifies that your emails are legitimate and improves deliverability. Set it up in Settings → Email Authentication.',
      },
    ],
  },
  {
    category: 'Campaigns',
    questions: [
      {
        question: 'Can I schedule campaigns?',
        answer: 'Yes! When creating a campaign, you can choose to send immediately or schedule it for a specific date and time.',
      },
      {
        question: 'How do I personalize emails?',
        answer: 'Use merge tags like {{firstName}}, {{lastName}}, or {{companyName}} in your email content. These will be replaced with actual contact data.',
      },
      {
        question: 'What is the difference between Email, SMS, and WhatsApp campaigns?',
        answer: 'Email campaigns are best for longer content and newsletters. SMS is great for short, time-sensitive messages. WhatsApp allows rich media and is popular in many regions.',
      },
    ],
  },
  {
    category: 'Contacts & Segments',
    questions: [
      {
        question: 'How do I create a segment?',
        answer: 'Go to Segments → New Segment, set conditions based on contact properties, tags, or behavior, and save. Use segments to target specific groups.',
      },
      {
        question: 'Can I add custom fields to contacts?',
        answer: 'Yes, you can add custom fields when importing contacts or manually edit contacts to add additional information.',
      },
      {
        question: 'How do I handle unsubscribes?',
        answer: 'Unsubscribes are automatically handled. Contacts who unsubscribe are removed from future campaigns and cannot be re-added manually.',
      },
    ],
  },
  {
    category: 'Templates',
    questions: [
      {
        question: 'Can I create my own templates?',
        answer: 'Yes! You can start from scratch, duplicate an existing template, or customize pre-built templates and save them for future use.',
      },
      {
        question: 'Are templates mobile-responsive?',
        answer: 'All our templates are mobile-responsive and will look great on any device. You can preview them on different screen sizes before sending.',
      },
    ],
  },
  {
    category: 'Billing & Plans',
    questions: [
      {
        question: 'What plans are available?',
        answer: 'We offer Free, Starter, Pro, and Enterprise plans. Each plan includes different features and limits. Check Settings → Billing for details.',
      },
      {
        question: 'How does the trial work?',
        answer: 'New accounts get a 14-day free trial with access to Pro features. No credit card required. You can upgrade anytime during or after the trial.',
      },
    ],
  },
];



