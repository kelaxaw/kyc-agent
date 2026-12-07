import { createContext, useContext } from 'react';

import { useQuery } from '@tanstack/react-query';

import { useApplicationsData } from '@/app/data';

import type { CaseReviewData } from '../data/case-review';

import { demoCaseReview } from '../data/demo-case-review';

export const CaseReviewDataContext = createContext<CaseReviewData>(demoCaseReview);

export function useCaseReview(caseId: string) {
  const applications = useApplicationsData();

  const data = useContext(CaseReviewDataContext);

  const application = useQuery({
    queryKey: ['applications', 'case', caseId],
    queryFn: ({ signal }) => applications.find(caseId, signal),
  });

  const runs = useQuery({
    queryKey: ['case-review', caseId, 'runs'],
    queryFn: ({ signal }) => data.retainedRuns(caseId, signal),
    enabled: Boolean(application.data),
  });

  return { application, runs };
}

export function useCaseMaterials(caseId: string, revision: number) {
  const data = useContext(CaseReviewDataContext);

  return useQuery({
    queryKey: ['case-review', caseId, revision, 'materials'],
    queryFn: ({ signal }) => data.materials(caseId, revision, signal),
  });
}
