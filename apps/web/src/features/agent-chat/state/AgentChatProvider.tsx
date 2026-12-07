import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

import type { AgentChatData } from '../data/agent-chat';

interface WorkspaceChatState {
  data: AgentChatData;
  drafts: Record<string, string>;
  updateDraft: (id: string, text: string, onlyIfCurrent?: string) => void;
}

const ChatContext = createContext<WorkspaceChatState | null>(null);

export function AgentChatProvider({
  data,
  children,
}: {
  data: AgentChatData;
  children: ReactNode;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const updateDraft = useCallback((id: string, text: string, onlyIfCurrent?: string) => {
    setDrafts((current) => {
      if (onlyIfCurrent !== undefined && current[id] !== onlyIfCurrent) return current;

      return { ...current, [id]: text };
    });
  }, []);

  return (
    <ChatContext.Provider value={{ data, drafts, updateDraft }}>{children}</ChatContext.Provider>
  );
}

export function useWorkspaceChat() {
  const context = useContext(ChatContext);

  if (!context) throw new Error('Missing agent chat provider');

  return context;
}
