import { Suspense, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CadenceProvider, useCadence } from './context/CadenceContext';
import { SplashController } from './components/SplashController';
import { WorkspaceShell } from './components/WorkspaceShell';
import { ToastContainer } from './components/ToastContainer';
import { OfflineIndicator } from './components/OfflineIndicator';

import {
  ManualSessionModal,
  preloadWrapUpModal,
  WelcomeTutorialModal,
  WrapUpModal,
} from './components/lazyModals';

function TutorialGate() {
  const { isTutorialOpen } = useCadence();
  if (!isTutorialOpen) return null;
  return (
    <Suspense fallback={null}>
      <WelcomeTutorialModal />
    </Suspense>
  );
}

function ModalGate() {
  const { pendingWrapUp, isManualModalOpen, timerDraft } = useCadence();
  const [wrapUpMounted, setWrapUpMounted] = useState(false);
  const [manualMounted, setManualMounted] = useState(false);

  useEffect(() => {
    if (pendingWrapUp) setWrapUpMounted(true);
  }, [pendingWrapUp]);
  useEffect(() => {
    if (isManualModalOpen) setManualMounted(true);
  }, [isManualModalOpen]);

  // A running timer will need wrap-up soon; fetch it during the session,
  // never on the critical first-load path.
  useEffect(() => {
    if (timerDraft.status === 'running') preloadWrapUpModal();
  }, [timerDraft.status]);

  return (
    <>
      {wrapUpMounted ? (
        <Suspense fallback={null}>
          <WrapUpModal />
        </Suspense>
      ) : null}
      {manualMounted ? (
        <Suspense fallback={null}>
          <ManualSessionModal />
        </Suspense>
      ) : null}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CadenceProvider>
        <SplashController />
        <WorkspaceShell />
        <ModalGate />
        <TutorialGate />
        <ToastContainer />
        <OfflineIndicator />
      </CadenceProvider>
    </ErrorBoundary>
  );
}
