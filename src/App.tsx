import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SnowfallCanvas } from './components/SnowfallCanvas';
import { ToastBar } from './components/ToastBar';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { AdminDashboardView } from './views/AdminDashboardView';
import { AdminGovernanceView } from './views/AdminGovernanceView';
import { EventsManagerView } from './views/EventsManagerView';
import { JudgeEvaluateView } from './views/JudgeEvaluateView';
import { JudgesManagerView } from './views/JudgesManagerView';
import { ParticipantDashboardView } from './views/ParticipantDashboardView';
import { ProjectorDisplayView } from './views/ProjectorDisplayView';
import { PublicLandingView } from './views/PublicLandingView';
import { RegistrationsView } from './views/RegistrationsView';
import { ResultsApprovalView } from './views/ResultsApprovalView';

function PlatformRouter() {
  const { activeRole, adminTab, projectorMode } = usePlatform();

  if (projectorMode) {
    return <ProjectorDisplayView />;
  }

  if (activeRole === 'public') {
    return <PublicLandingView />;
  }

  if (activeRole === 'participant') {
    return (
      <AppShell>
        <ParticipantDashboardView />
      </AppShell>
    );
  }

  if (activeRole === 'judge') {
    return (
      <AppShell>
        <JudgeEvaluateView />
      </AppShell>
    );
  }

  return (
    <AppShell>
      {adminTab === 'monitoring' && <AdminDashboardView />}
      {adminTab === 'events' && <EventsManagerView />}
      {adminTab === 'registrations' && <RegistrationsView />}
      {adminTab === 'judges' && <JudgesManagerView />}
      {adminTab === 'results' && <ResultsApprovalView />}
      {adminTab === 'governance' && <AdminGovernanceView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlatformProvider>
        <SnowfallCanvas />
        <PlatformRouter />
        <ToastBar />
      </PlatformProvider>
    </ErrorBoundary>
  );
}
