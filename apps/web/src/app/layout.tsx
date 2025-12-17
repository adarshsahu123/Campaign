import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { QueryProvider } from '@/components/providers/query-provider';
import { WebSocketProvider } from '@/components/providers/websocket-provider';
import { TokenRefreshProvider } from '@/components/providers/token-refresh-provider';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as SonnerToaster } from 'sonner';
import './globals.css';

const fontBody = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'VIZIQO - Multi-Channel Marketing Automation',
    template: '%s | VIZIQO',
  },
  description:
    'Email, SMS & WhatsApp campaigns made simple for Indian businesses. The most affordable marketing automation platform.',
  keywords: [
    'email marketing',
    'SMS marketing',
    'WhatsApp marketing',
    'marketing automation',
    'India',
    'DLT',
    'campaigns',
  ],
  authors: [{ name: 'VIZIQO' }],
  creator: 'VIZIQO',
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${fontBody.variable} ${fontMono.variable} font-sans min-h-screen bg-background antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem={true}
          disableTransitionOnChange
        >
          <ErrorBoundary>
            <QueryProvider>
              <TokenRefreshProvider>
                <WebSocketProvider>
                  {children}
                  <Toaster />
                  <SonnerToaster position="top-right" />
                </WebSocketProvider>
              </TokenRefreshProvider>
            </QueryProvider>
          </ErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  );
}

