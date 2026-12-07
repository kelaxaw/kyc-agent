import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { BrowserRouter, Navigate, Route, Routes } from 'react-router';

import { DemoDataProviders } from './app/DemoDataProviders';

import { WorkspaceLayout } from './app/WorkspaceLayout';

import ApplicationsPage from './pages/applications/ApplicationsPage';

import CasePage from './pages/case/CasePage';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <DemoDataProviders>
        <BrowserRouter>
          <Routes>
            <Route element={<WorkspaceLayout />}>
              <Route index element={<Navigate replace to="/applications" />} />
              <Route path="applications" element={<ApplicationsPage />} />
              <Route path="cases/:caseId" element={<CasePage />} />
              <Route path="*" element={<Navigate replace to="/applications" />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </DemoDataProviders>
    </QueryClientProvider>
  );
}
