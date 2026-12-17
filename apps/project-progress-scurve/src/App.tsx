import { connectToHostApp as connectToHostAppImpl } from '@cognite/app-sdk';
import type { HostAppAPI } from '@cognite/app-sdk';
import { CogniteSdkProvider, useCogniteSdk } from '@cognite/app-sdk/react';
// Import per-component, not from the `@cognite/aura/components` barrel: the
// barrel pulls in Aura's whole dependency graph (including large libraries like
// mermaid and shiki), which slows the build and can exhaust memory in CI.
import { Alert, AlertDescription } from '@cognite/aura/components/alert';
import { Loader } from '@cognite/aura/components/loader';
import { useEffect, useMemo, useState } from 'react';
import type { ComponentProps } from 'react';

import { SCurveView } from './components/SCurveView';
import { createCdfProgressService, type ProgressService } from './services/progressService';
import { SCurveStateProvider } from './viewmodel/SCurveStateProvider';

type AppApi = Pick<HostAppAPI, 'syncInternalState'>;
type AppConnectResult = { api: AppApi; initialState?: string };

const loadingFallback = (
  <main className="flex min-h-screen items-center justify-center bg-muted/50 text-foreground">
    <div className="inline-flex items-center gap-3 text-muted-foreground" aria-live="polite">
      <Loader size={20} />
      <span>Loading project...</span>
    </div>
  </main>
);

const errorFallback = (
  <main className="flex min-h-screen items-center justify-center bg-muted/50 p-4 text-foreground">
    <Alert variant="error" className="max-w-sm">
      <AlertDescription>Failed to connect to Fusion host</AlertDescription>
    </Alert>
  </main>
);

type AppContentProps = {
  connection: AppConnectResult | null;
  progressService?: ProgressService;
};

function AppContent({ connection, progressService }: AppContentProps) {
  const client = useCogniteSdk();
  const service = useMemo(
    () => progressService ?? createCdfProgressService(client.instances),
    [progressService, client]
  );

  // Wait for the host connection so the discipline can be restored from the shared URL.
  if (!connection) return loadingFallback;

  return (
    <SCurveStateProvider progressService={service} hostApi={connection.api} initialState={connection.initialState}>
      <SCurveView />
    </SCurveStateProvider>
  );
}

type AppProps = {
  deps?: ComponentProps<typeof CogniteSdkProvider>['deps'];
  connectToHostApp?: () => Promise<AppConnectResult>;
  /** Overrides the CDF-backed service, for tests. */
  progressService?: ProgressService;
};

function App({ deps, connectToHostApp = deps?.connectToHostApp ?? connectToHostAppImpl, progressService }: AppProps) {
  const [connection, setConnection] = useState<AppConnectResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    void connectToHostApp().then((result) => {
      if (!cancelled) setConnection(result);
    });
    return () => {
      cancelled = true;
    };
  }, [connectToHostApp]);

  return (
    <CogniteSdkProvider loadingFallback={loadingFallback} errorFallback={errorFallback} deps={deps}>
      <AppContent connection={connection} progressService={progressService} />
    </CogniteSdkProvider>
  );
}

export default App;
