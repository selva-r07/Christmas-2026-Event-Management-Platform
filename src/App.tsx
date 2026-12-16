/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LayoutShell } from './components/LayoutShell';
import { PortalProvider, usePortal } from './context/PortalContext';
import { AdminSettingsView } from './views/AdminSettingsView';
import { AuditLogView } from './views/AuditLogView';
import { BatchOverviewView } from './views/BatchOverviewView';
import { FacultyDashboardView } from './views/FacultyDashboardView';
import { FacultyEvaluateView } from './views/FacultyEvaluateView';
import { FacultyPanelView } from './views/FacultyPanelView';
import { LandingPageView } from './views/LandingPageView';
import { MarkingSchemesView } from './views/MarkingSchemesView';
import { QrLinksView } from './views/QrLinksView';
import { ResultsTableView } from './views/ResultsTableView';
import { ReviewsBuilderView } from './views/ReviewsBuilderView';
import { StudentsView } from './views/StudentsView';
import { TemporaryStudentIntakeView } from './views/TemporaryStudentIntakeView';
import { UniversalBoardView } from './views/UniversalBoardView';

function readTemporaryLinkTokenFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('link') ?? params.get('qr');
    return val ? val.trim() : null;
  } catch {
    return null;
  }
}

function WorkspaceRouter() {
  const [linkToken, setLinkToken] = useState<string | null>(() =>
    readTemporaryLinkTokenFromUrl()
  );
  const { authLoading, authRole, activeWorkspaceRole, activeView } = usePortal();

  if (linkToken !== null) {
    return (
      <TemporaryStudentIntakeView
        token={linkToken}
        onExit={() => {
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('link');
            url.searchParams.delete('qr');
            window.history.replaceState({}, '', url.pathname + url.search + url.hash);
          } catch {
            // ignore history error
          }
          setLinkToken(null);
        }}
      />
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background text-on-background flex items-center justify-center">
        <div className="apple-glass rounded-[16px] px-6 py-4 flex items-center gap-3">
          <Loader2 className="w-4 h-4 text-[#0A84FF] motion-safe:animate-spin" />
          <span className="text-[14px] font-medium text-text-secondary">
            Connecting to Loyola Project Evaluation Portal...
          </span>
        </div>
      </div>
    );
  }

  if (authRole === 'public' || authRole === 'unauthorized' || !activeWorkspaceRole) {
    return <LandingPageView />;
  }

  const isAdmin = activeWorkspaceRole === 'admin';

  const renderView = () => {
    if (!isAdmin) {
      switch (activeView) {
        case 'faculty-evaluate':
          return <FacultyEvaluateView />;
        case 'faculty-dashboard':
        default:
          return <FacultyDashboardView />;
      }
    }

    switch (activeView) {
      case 'batch-overview':
        return <BatchOverviewView />;
      case 'students':
        return <StudentsView />;
      case 'qr-links':
        return <QrLinksView />;
      case 'reviews-builder':
        return <ReviewsBuilderView />;
      case 'marking-schemes':
        return <MarkingSchemesView />;
      case 'results-table':
        return <ResultsTableView />;
      case 'faculty-panel':
        return <FacultyPanelView />;
      case 'admin-settings':
        return <AdminSettingsView />;
      case 'audit-log':
        return <AuditLogView />;
      case 'faculty-dashboard':
        return <FacultyDashboardView />;
      case 'faculty-evaluate':
        return <FacultyEvaluateView />;
      case 'universal-board':
      default:
        return <UniversalBoardView />;
    }
  };

  return <LayoutShell>{renderView()}</LayoutShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalProvider>
        <WorkspaceRouter />
      </PortalProvider>
    </ErrorBoundary>
  );
}
