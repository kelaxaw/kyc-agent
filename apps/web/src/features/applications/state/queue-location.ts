import type { QueueParams, QueueSort, QueueView, ReviewTarget } from '../data/applications';

export const viewNames = {
  'needs-action': 'Needs action',
  all: 'All applications',
  automation: 'Automation log',
} satisfies Record<QueueView, string>;

export const queuePath = '/applications';

export function defaultSort(view: QueueView): QueueSort {
  return view === 'needs-action' ? 'oldest' : 'newest';
}

export function readQueueParams(params: URLSearchParams): QueueParams {
  const rawView = params.get('view');

  const view = rawView === 'all' || rawView === 'automation' ? rawView : 'needs-action';

  const rawSort = params.get('sort');

  const sort =
    rawSort === 'oldest' || rawSort === 'newest' || rawSort === 'company'
      ? rawSort
      : defaultSort(view);

  const page = Number(params.get('page'));

  return {
    view,
    sort,
    search: params.get('q') ?? '',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function queueLocation(params: QueueParams) {
  const search = new URLSearchParams();

  if (params.view !== 'needs-action') search.set('view', params.view);

  if (params.search) search.set('q', params.search);

  if (params.sort !== defaultSort(params.view)) search.set('sort', params.sort);

  if (params.page > 1) search.set('page', String(params.page));

  return queuePath + (search.size ? '?' + search : '');
}

export function reviewLocation(target: ReviewTarget) {
  const search = new URLSearchParams({ revision: String(target.revision) });

  if (target.turnId) search.set('turn', target.turnId);

  if (target.finding) search.set('finding', target.finding);

  if (target.materialId) search.set('material', target.materialId);

  return '/cases/' + encodeURIComponent(target.caseId) + '?' + search;
}
