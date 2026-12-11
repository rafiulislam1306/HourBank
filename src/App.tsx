import { useEffect } from 'react';
import { setGlassTempo } from '@/components/liquid-glass/engine';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CadenceProvider } from './context/CadenceContext';
import { SplashController } from './components/SplashController';
import { WorkspaceShell } from './components/WorkspaceShell';
import { WrapUpModal } from './components/WrapUpModal';
import { ManualSessionModal } from './components/ManualSessionModal';
import { WelcomeTutorialModal } from './components/WelcomeTutorialModal';
import { ToastContainer } from './components/ToastContainer';
import { OfflineIndicator } from './components/OfflineIndicator';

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
        <WelcomeTutorialModal />
        <ToastContainer />
        <OfflineIndicator />
      </CadenceProvider>
    </ErrorBoundary>
  );
}
