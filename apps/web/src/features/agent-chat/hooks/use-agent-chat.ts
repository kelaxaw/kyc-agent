import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';

import { threadKey } from '../data/agent-chat';

import { useWorkspaceChat } from '../state/AgentChatProvider';

export function useAgentChat(caseId: string) {
  const client = useQueryClient();

  const { data, drafts, updateDraft } = useWorkspaceChat();

  const key = threadKey(caseId);

  const draft = drafts[caseId] ?? '';

  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => data.read(caseId, signal),
  });

  const sendKey = [...key, 'send'];

  const statuses = useMutationState({
    filters: { mutationKey: sendKey, exact: true },
    select: (mutation) => mutation.state.status,
  });

  const status = statuses.at(-1);

  const mutation = useMutation({
    mutationKey: sendKey,
    mutationFn: ({ target, text }: { target: string; text: string }) =>
      data.send(target, text.trim()),
    onSuccess: async (_, { target, text }) => {
      const targetKey = threadKey(target);

      updateDraft(target, '', text);

      await client.invalidateQueries({ queryKey: targetKey, exact: true });
    },
  });

  function handleDraftChange(text: string) {
    updateDraft(caseId, text);
  }

  function handleSend() {
    if (
      !draft.trim() ||
      !query.isSuccess ||
      client.isMutating({ mutationKey: sendKey, exact: true })
    )
      return;

    mutation.mutate({ target: caseId, text: draft });
  }

  return { query, draft, status, handleDraftChange, handleSend };
}
