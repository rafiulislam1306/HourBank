import { lazy, Suspense, useEffect } from 'react';
import { setGlassTempo } from '@/components/liquid-glass/engine';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CadenceProvider, useCadence } from './context/CadenceContext';
import { SplashController } from './components/SplashController';
import { WorkspaceShell } from './components/WorkspaceShell';
import { WrapUpModal } from './components/WrapUpModal';
import { ManualSessionModal } from './components/ManualSessionModal';
import { ToastContainer } from './components/ToastContainer';
import { OfflineIndicator } from './components/OfflineIndicator';

const WelcomeTutorialModal = lazy(() =>
  import('./components/WelcomeTutorialModal').then((m) => ({ default: m.WelcomeTutorialModal })),
);

function TutorialGate() {
  const { isTutorialOpen } = useCadence();
  if (!isTutorialOpen) return null;
  return (
    <Suspense fallback={null}>
      <WelcomeTutorialModal />
    </Suspense>
  );
}

export default function App() {
  useEffect(() => {
    setGlassTempo('quick');
  }, []);

  return (
    <ErrorBoundary>
      <CadenceProvider>
        <SplashController />
        <WorkspaceShell />
        <WrapUpModal />
        <ManualSessionModal />
        <TutorialGate />
        <ToastContainer />
        <OfflineIndicator />
      </CadenceProvider>
    </ErrorBoundary>
  );
}
