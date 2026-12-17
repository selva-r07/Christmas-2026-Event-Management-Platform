/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LayoutShell } from './components/LayoutShell';
import { ToastViewport } from './components/ToastViewport';
import { LoaderFive, LoaderOne } from './components/ui/unique-loader-components';
import { PortalProvider, usePortal } from './context/PortalContext';

const AdminSettingsView = lazy(() =>
  import('./views/AdminSettingsView').then((m) => ({ default: m.AdminSettingsView }))
);
const AuditLogView = lazy(() =>
  import('./views/AuditLogView').then((m) => ({ default: m.AuditLogView }))
);
const BatchOverviewView = lazy(() =>
  import('./views/BatchOverviewView').then((m) => ({ default: m.BatchOverviewView }))
);
const FacultyDashboardView = lazy(() =>
  import('./views/FacultyDashboardView').then((m) => ({ default: m.FacultyDashboardView }))
);
const FacultyEvaluateView = lazy(() =>
  import('./views/FacultyEvaluateView').then((m) => ({ default: m.FacultyEvaluateView }))
);
const FacultyPanelView = lazy(() =>
  import('./views/FacultyPanelView').then((m) => ({ default: m.FacultyPanelView }))
);
const LandingPageView = lazy(() =>
  import('./views/LandingPageView').then((m) => ({ default: m.LandingPageView }))
);
const MarkingSchemesView = lazy(() =>
  import('./views/MarkingSchemesView').then((m) => ({ default: m.MarkingSchemesView }))
);
const QrLinksView = lazy(() =>
  import('./views/QrLinksView').then((m) => ({ default: m.QrLinksView }))
);
const ResultsTableView = lazy(() =>
  import('./views/ResultsTableView').then((m) => ({ default: m.ResultsTableView }))
);
const ReviewsBuilderView = lazy(() =>
  import('./views/ReviewsBuilderView').then((m) => ({ default: m.ReviewsBuilderView }))
);
const StudentsView = lazy(() =>
  import('./views/StudentsView').then((m) => ({ default: m.StudentsView }))
);
const TemporaryStudentIntakeView = lazy(() =>
  import('./views/TemporaryStudentIntakeView').then((m) => ({
    default: m.TemporaryStudentIntakeView,
  }))
);
const UniversalBoardView = lazy(() =>
  import('./views/UniversalBoardView').then((m) => ({ default: m.UniversalBoardView }))
);

function readTemporaryLinkTokenFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('link') ?? params.get('qr');
    return val ? val.trim() : null;
  } catch {
    return null;
  }
}

function PortalLoaderScreen() {
  return (
    <div className="min-h-screen bg-background text-on-background flex items-center justify-center px-4">
      <div className="apple-glass rounded-[18px] px-7 py-5 flex flex-col items-center gap-4">
        <LoaderOne />
        <div className="text-[14px] tracking-wide text-on-surface">
          <LoaderFive text="LOYOLA PEMP" />
        </div>
      </div>
    </div>
  );
}

function WorkspaceViewFallback() {
  return (
    <div className="min-h-[45vh] flex items-center justify-center px-4">
      <div className="apple-glass rounded-[16px] px-6 py-4 flex flex-col items-center gap-3">
        <LoaderOne />
        <span className="text-[12.5px] font-medium text-text-secondary">Loading view...</span>
      </div>
    </div>
  );
}

const LINK_TOKEN_STORAGE_KEY = 'pemp_temporary_link_token';

function WorkspaceRouter() {
  // Mask the QR link token: capture it from the URL once, keep it only in
  // this tab's session storage (survives refresh, gone when the tab closes),
  // then scrub it from the address bar so it cannot be casually copied or
  // shoulder-surfed. The token itself is a 28-char random secret, and every
  // action still requires a verified Google sign-in matching an active
  // student record, enforced server-side by Firestore rules.
  const [linkToken, setLinkToken] = useState<string | null>(() => {
    const fromUrl = readTemporaryLinkTokenFromUrl();
    if (fromUrl) {
      try {
        window.sessionStorage.setItem(LINK_TOKEN_STORAGE_KEY, fromUrl);
      } catch {
        // ignore storage error
      }
      return fromUrl;
    }
    try {
      return window.sessionStorage.getItem(LINK_TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const { authLoading, authRole, activeWorkspaceRole, activeView } = usePortal();

  useEffect(() => {
    if (linkToken === null) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('link') || url.searchParams.has('qr')) {
        url.searchParams.delete('link');
        url.searchParams.delete('qr');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch {
      // ignore history error
    }
  }, [linkToken]);

  if (linkToken !== null) {
    return (
      <>
        <Suspense fallback={<PortalLoaderScreen />}>
          <TemporaryStudentIntakeView
          token={linkToken}
          onExit={() => {
            try {
              window.sessionStorage.removeItem(LINK_TOKEN_STORAGE_KEY);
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
        </Suspense>
        <ToastViewport />
      </>
    );
  }

  if (authLoading) {
    return <PortalLoaderScreen />;
  }

  if (authRole === 'public' || authRole === 'unauthorized' || !activeWorkspaceRole) {
    return (
      <>
        <Suspense fallback={<PortalLoaderScreen />}>
          <LandingPageView />
        </Suspense>
        <ToastViewport />
      </>
    );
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

  return (
    <LayoutShell>
      <Suspense fallback={<WorkspaceViewFallback />}>{renderView()}</Suspense>
    </LayoutShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <PortalProvider>
          <WorkspaceRouter />
        </PortalProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
