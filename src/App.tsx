import { ErrorBoundary } from './components/ErrorBoundary';
import { CadenceProvider } from './context/CadenceContext';
import { WorkspaceShell } from './components/WorkspaceShell';
import { WrapUpModal } from './components/WrapUpModal';
import { ManualSessionModal } from './components/ManualSessionModal';
import { ToastContainer } from './components/ToastContainer';

export default function App() {
  return (
    <ErrorBoundary>
      <CadenceProvider>
        <WorkspaceShell />
        <WrapUpModal />
        <ManualSessionModal />
        <ToastContainer />
      </CadenceProvider>
    </ErrorBoundary>
  );
}
