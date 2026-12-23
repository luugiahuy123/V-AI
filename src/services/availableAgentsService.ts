import { vaiHttpClient } from '@/lib/axios';

export interface MyAvailableAiAgentDto {
  publicId: string;
  code: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  displayOrder?: number;
}

export interface MyAvailableAiAgentListResponseDto {
  items?: MyAvailableAiAgentDto[] | null;
}

export const availableAgentsService = {
  async getAvailableAgents(signal?: AbortSignal): Promise<MyAvailableAiAgentDto[]> {
    const { data } = await vaiHttpClient.get<MyAvailableAiAgentListResponseDto>(
      '/ai/agents/available',
      { signal },
    );

    const items = Array.isArray(data?.items) ? data.items : [];
    return [...items]
      .filter((item) => Boolean(item && item.publicId))
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  },
};
