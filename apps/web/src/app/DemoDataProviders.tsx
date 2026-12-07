import type { ReactNode } from 'react';

import { ApplicationsDataContext } from '@/app/data';

import { demoApplications } from '@/features/applications/data/demo-applications';

import { CaseReviewDataContext } from '@/features/case-review/hooks/use-case-review';

import { demoCaseReview } from '@/features/case-review/data/demo-case-review';

import { AgentChatProvider } from '@/features/agent-chat/state/AgentChatProvider';

import { demoAgentChat } from '@/features/agent-chat/data/demo-agent-chat';

import { CompanyMessagesDataContext } from '@/features/company-messages/data/company-messages';

import { demoCompanyMessages } from '@/features/company-messages/data/demo-company-messages';

export function DemoDataProviders({ children }: { children: ReactNode }) {
  return (
    <ApplicationsDataContext.Provider value={demoApplications}>
      <CaseReviewDataContext.Provider value={demoCaseReview}>
        <CompanyMessagesDataContext.Provider value={demoCompanyMessages}>
          <AgentChatProvider data={demoAgentChat}>{children}</AgentChatProvider>
        </CompanyMessagesDataContext.Provider>
      </CaseReviewDataContext.Provider>
    </ApplicationsDataContext.Provider>
  );
}
