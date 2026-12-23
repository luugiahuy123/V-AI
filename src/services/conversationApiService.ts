import { httpClient } from '@/lib/axios';
import type {
  ApiActionResponse,
  ChatAttachment,
  ChatMessage,
  Conversation,
  ListQueryParams,
  PaginatedResult,
} from '@/types';
import {
  type BackendPagedResponse,
  mapBackendPagedResult,
  toBackendQueryParams,
} from './apiMappers';

export interface CreateConversationPayload {
  title: string;
  agentId?: string;
  modelCode: string;
  knowledgeBaseIds?: string[];
}

export interface PatchConversationPayload {
  title?: string;
  isPinned?: boolean;
  modelCode?: string;
  knowledgeBaseIds?: string[];
}

export interface AppendUserMessagePayload {
  content: string;
  attachments?: Pick<ChatAttachment, 'name' | 'size' | 'fileType'>[];
}

/**
 * Real Backend Conversation & Message HTTP Service (prepared for Phase 04–05 Workspace cutover).
 * Never auto-falls back to Mock Data when an API error occurs.
 */
export const conversationApiService = {
  async getMyConversations(
    params: ListQueryParams = {},
  ): Promise<PaginatedResult<Conversation>> {
    const { data } = await httpClient.get<BackendPagedResponse<Conversation>>(
      '/conversations',
      { params: toBackendQueryParams(params) },
    );
    return mapBackendPagedResult(data);
  },

  async getConversationById(id: string): Promise<Conversation> {
    const { data } = await httpClient.get<Conversation>(`/conversations/${id}`);
    return {
      ...data,
      messages: data.messages ?? [],
    };
  },

  async createConversation(payload: CreateConversationPayload): Promise<Conversation> {
    const { data } = await httpClient.post<Conversation>('/conversations', payload);
    return {
      ...data,
      messages: data.messages ?? [],
    };
  },

  async patchConversation(
    id: string,
    payload: PatchConversationPayload,
  ): Promise<Conversation> {
    const { data } = await httpClient.patch<Conversation>(`/conversations/${id}`, payload);
    return {
      ...data,
      messages: data.messages ?? [],
    };
  },

  async deleteConversation(id: string): Promise<ApiActionResponse> {
    await httpClient.delete(`/conversations/${id}`);
    return { success: true, message: 'Đã xóa cuộc trò chuyện.' };
  },

  async getMessages(conversationId: string): Promise<ChatMessage[]> {
    const { data } = await httpClient.get<ChatMessage[]>(
      `/conversations/${conversationId}/messages`,
    );
    return data;
  },

  async appendUserMessage(
    conversationId: string,
    payload: AppendUserMessagePayload,
  ): Promise<ChatMessage> {
    const { data } = await httpClient.post<ChatMessage>(
      `/conversations/${conversationId}/messages`,
      {
        role: 'user',
        content: payload.content,
        attachments: payload.attachments ?? [],
      },
    );
    return data;
  },

  async setMessageFeedback(
    conversationId: string,
    messageId: string,
    feedback: 'like' | 'dislike' | null,
  ): Promise<void> {
    await httpClient.post(`/conversations/${conversationId}/messages/${messageId}/feedback`, {
      feedback,
    });
  },
};
