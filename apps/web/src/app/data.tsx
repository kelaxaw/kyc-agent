import { createContext, useContext } from 'react';

import type { ApplicationsData } from '@/features/applications/data/applications';

export const ApplicationsDataContext = createContext<ApplicationsData | null>(null);

export function useApplicationsData() {
  const data = useContext(ApplicationsDataContext);

  if (!data) throw new Error('Missing applications data provider');

  return data;
}
