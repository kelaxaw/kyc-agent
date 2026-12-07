import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompanyMessagesData } from '../data/company-messages';

import type { SendCompanyMessage } from '../data/company-messages';

import { clearDeliveredDraft } from '../state/company-draft';

export function useCompanyMessages(caseId: string, revision?: number) {
  const data = useCompanyMessagesData();

  return useQuery({
    queryKey: ['company-messages', caseId, revision],
    queryFn: ({ signal }) => data.read(caseId, revision, signal),
  });
}

export function useSendCompanyMessage(caseId: string) {
  const data = useCompanyMessagesData();

  const client = useQueryClient();

  const mutationKey = ['send-company-message', caseId];

  const pending = useIsMutating({ mutationKey, exact: true }) > 0;

  const mutation = useMutation({
    mutationKey,
    mutationFn: (message: SendCompanyMessage) => data.send(caseId, message),
    onSuccess: async (message) => {
      clearDeliveredDraft(caseId, message.id);

      await Promise.all([
        client.invalidateQueries({ queryKey: ['company-messages', caseId] }),
        client.invalidateQueries({ queryKey: ['agent-chat', caseId] }),
      ]);
    },
  });

  return { mutation, pending };
}
