import { useQuery } from '@tanstack/react-query';

import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { useApplicationsData } from '@/app/data';

import type { QueueParams, QueueView } from '../data/applications';

import { defaultSort, queueLocation, readQueueParams } from '../state/queue-location';

export function useApplications() {
  const data = useApplicationsData();

  const [searchParams] = useSearchParams();

  const params = readQueueParams(searchParams);

  const navigate = useNavigate();

  const location = useLocation();

  const query = useQuery({
    queryKey: ['applications', 'queue', params],
    queryFn: ({ signal }) => data.list(params, signal),
  });

  function update(values: Partial<QueueParams>, replace = false) {
    void navigate(queueLocation({ ...params, page: 1, ...values }), { replace });
  }

  function switchView(view: QueueView) {
    return queueLocation({ ...params, view, sort: defaultSort(view), page: 1 });
  }

  return { query, params, update, switchView, returnTo: location.pathname + location.search };
}
