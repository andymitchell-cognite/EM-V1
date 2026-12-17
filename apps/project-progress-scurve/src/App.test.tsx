import type { ConnectToHostAppResult, HostAppAPI } from '@cognite/app-sdk';
import { CogniteClient } from '@cognite/sdk';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sampleRecords } from './__mocks__/progress';
import App from './App';
import type { ProgressService } from './services/progressService';

type AppDeps = NonNullable<ComponentProps<typeof App>['deps']>;
type AppApi = Pick<HostAppAPI, 'syncInternalState'>;

describe('App', () => {
  let service: ProgressService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = { listRecords: vi.fn(() => Promise.resolve(sampleRecords)) };
  });

  it('renders loading state while connecting to Fusion', () => {
    renderWithQuery(
      <App deps={makeLoadingDeps()} connectToHostApp={() => new Promise<never>(() => undefined)} progressService={service} />
    );
    expect(screen.getByText('Loading project...')).toBeInTheDocument();
  });

  it('shows the overall S-curve with KPIs once data loads', async () => {
    renderWithQuery(<App deps={makeDeps()} connectToHostApp={makeConnectedFn()} progressService={service} />);

    await waitFor(() => expect(screen.getByText('All disciplines S-curve')).toBeInTheDocument());
    expect(screen.getByText('HO-TEST-01')).toBeInTheDocument();
    expect(screen.getByText('24.0%')).toBeInTheDocument(); // weighted actual
    expect(screen.getByText('30.0%')).toBeInTheDocument(); // weighted plan
    expect(screen.getByText('-6.0 pts')).toBeInTheDocument();
    expect(screen.getByText(/behind plan/)).toBeInTheDocument();
  });

  it('restores the discipline from the shared URL state', async () => {
    renderWithQuery(
      <App
        deps={makeDeps()}
        connectToHostApp={makeConnectedFn(makeApi(), JSON.stringify({ discipline: 'Hull' }))}
        progressService={service}
      />
    );
    await waitFor(() => expect(screen.getByText('Hull S-curve')).toBeInTheDocument());
    expect(screen.getByText('40.0%')).toBeInTheDocument();
  });

  it('shows an error with a retry action when loading fails', async () => {
    service.listRecords = vi.fn(() => Promise.reject(new Error('Missing dataModelInstancesAcl:READ')));
    renderWithQuery(<App deps={makeDeps()} connectToHostApp={makeConnectedFn()} progressService={service} />);

    await waitFor(() => expect(screen.getByText(/Couldn’t load progress data/)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('shows an empty state when there are no records', async () => {
    service.listRecords = vi.fn(() => Promise.resolve([]));
    renderWithQuery(<App deps={makeDeps()} connectToHostApp={makeConnectedFn()} progressService={service} />);
    await waitFor(() => expect(screen.getByText('No progress records yet')).toBeInTheDocument());
  });
});

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

function makeApi(): AppApi {
  return { syncInternalState: vi.fn<HostAppAPI['syncInternalState']>(() => Promise.resolve(true)) };
}

function makeConnectedFn(api: AppApi = makeApi(), initialState?: string) {
  return vi.fn(() => Promise.resolve({ api, initialState }));
}

function makeDeps(): AppDeps {
  return {
    connectToHostApp: vi.fn<AppDeps['connectToHostApp']>(() =>
      Promise.resolve({
        api: {
          getProject: vi.fn<HostAppAPI['getProject']>(() => Promise.resolve('hanwhaocean-datamodel-sandbox')),
          getBaseUrl: vi.fn<HostAppAPI['getBaseUrl']>(() => Promise.resolve('https://cognite.test')),
          getAccessToken: vi.fn<HostAppAPI['getAccessToken']>(() => Promise.resolve('test-token')),
          getAppId: vi.fn<HostAppAPI['getAppId']>(() => Promise.resolve('test-app-id')),
        } as Partial<HostAppAPI> as HostAppAPI,
      })
    ),
    createClient: vi.fn<AppDeps['createClient']>((config) => new CogniteClient(config)),
  };
}

function makeLoadingDeps(): AppDeps {
  return {
    connectToHostApp: vi.fn<AppDeps['connectToHostApp']>(() => new Promise<ConnectToHostAppResult>(() => undefined)),
    createClient: vi.fn<AppDeps['createClient']>((config) => new CogniteClient(config)),
  };
}
