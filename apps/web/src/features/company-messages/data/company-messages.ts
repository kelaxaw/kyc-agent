import { createContext, useContext } from 'react';

export interface CompanyMessage {
  id: string;
  revision: number;
  direction: 'incoming' | 'outgoing';
  text: string;
  sentAt: string;
  attachment?: { materialId: string; label: string };
}

export interface SendCompanyMessage {
  id: string;
  revision: number;
  text: string;
}

export interface CompanyMessagesData {
  read(
    caseId: string,
    revision: number | undefined,
    signal: AbortSignal,
  ): Promise<CompanyMessage[]>;

  send(caseId: string, message: SendCompanyMessage): Promise<CompanyMessage>;
}

export const CompanyMessagesDataContext = createContext<CompanyMessagesData | null>(null);

export function useCompanyMessagesData() {
  const data = useContext(CompanyMessagesDataContext);

  if (!data) throw new Error('Missing company messages data provider');

  return data;
}
