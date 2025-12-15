import { Sidebar } from '@/components/layout/sidebar';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { OnboardingProvider } from '@/contexts/onboarding-context';
import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard';
import { ErrorBoundary } from '@/components/error-boundary';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedRoute>
      <ErrorBoundary>
        <OnboardingProvider>
          <div className="min-h-screen bg-background">
            <Sidebar />
            <main className="main-content">{children}</main>
            <OnboardingWizard />
          </div>
        </OnboardingProvider>
      </ErrorBoundary>
    </ProtectedRoute>
  );
}

