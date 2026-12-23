import axios from 'axios';
import { ApiRequestError, vaiHttpClient } from '@/lib/axios';

export interface ConversationTurnLimitDto {
  isEnabled: boolean;
  maxTurns: number | null;
  usedTurns: number | null;
  remainingTurns: number | null;
  shouldWarn: boolean;
  isLimitReached: boolean;
}

export interface ConversationDto {
  publicId: string;
  title: string;
  isPinned: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string | null;
  agentPublicId?: string | null;
  agentCode?: string | null;
  agentName?: string | null;
  agentIcon?: string | null;
  turnLimit?: ConversationTurnLimitDto | null;
}

export interface ConversationListResponseDto {
  items: ConversationDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface MessageDto {
  id: number;
  conversationPublicId: string;
  role: 'user' | 'assistant' | string;
  content: string;
  status: string;
  replyToMessageId?: number | null;
  errorCode?: string | null;
  canRetry?: boolean;
  interruptionMessage?: string | null;
  createdAt: string;
  updatedAt: string | null;
  /** Client-only fields for stable React keys and streaming UI state */
  clientKey?: string;
  uiState?: 'waiting' | 'streaming' | 'completed' | 'failed' | 'cancelled';
  errorMessage?: string | null;
  isRetrying?: boolean;
  isNetworkDisconnected?: boolean;
}

export interface MessageListResponseDto {
  conversationPublicId: string;
  items: MessageDto[];
  pageSize: number;
  hasMore: boolean;
  nextCursor: number | null;
}

export interface CreateMessageResponseDto {
  message: MessageDto;
  conversation: ConversationDto;
}

export interface GetConversationsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  isPinned?: boolean;
  isArchived?: boolean;
}

export interface GetMessagesParams {
  pageSize?: number;
  beforeMessageId?: number;
}

export interface ConversationErrorInfo {
  status?: number;
  message: string;
  isNetworkError: boolean;
}

export function isRequestCanceled(err: unknown): boolean {
  if (axios.isCancel(err)) return true;
  if (err && typeof err === 'object' && 'code' in err) {
    return (err as { code?: string }).code === 'ERR_CANCELED';
  }
  return false;
}

export function getConversationErrorMessage(
  err: unknown,
  fallback = 'Đã xảy ra lỗi khi xử lý cuộc trò chuyện. Vui lòng thử lại.',
): ConversationErrorInfo {
  if (err instanceof ApiRequestError) {
    if (err.isNetworkError || (err.status !== undefined && err.status >= 500)) {
      return {
        status: err.status,
        message: 'Kết nối đến máy chủ bị gián đoạn. Vui lòng thử lại.',
        isNetworkError: true,
      };
    }

    switch (err.status) {
      case 400:
        return {
          status: 400,
          message: err.message || 'Thông tin nhập không hợp lệ.',
          isNetworkError: false,
        };
      case 401:
        return {
          status: 401,
          message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
          isNetworkError: false,
        };
      case 403:
        return {
          status: 403,
          message:
            err.message ||
            'Tài khoản không đủ điều kiện truy cập hoặc chưa liên kết mã nhân viên.',
          isNetworkError: false,
        };
      case 404:
        return {
          status: 404,
          message: 'Cuộc trò chuyện không tồn tại hoặc bạn không có quyền truy cập.',
          isNetworkError: false,
        };
      case 409:
        return {
          status: 409,
          message: 'Cuộc trò chuyện đang được lưu trữ, cần khôi phục trước khi gửi tin nhắn.',
          isNetworkError: false,
        };
      default:
        return {
          status: err.status,
          message: err.message || fallback,
          isNetworkError: false,
        };
    }
  }

  if (err instanceof Error) {
    return {
      message: err.message || fallback,
      isNetworkError: false,
    };
  }

  return {
    message: fallback,
    isNetworkError: false,
  };
}

export const conversationService = {
  async createConversation(title?: string): Promise<ConversationDto> {
    const trimmed = title?.trim();
    const payload = trimmed ? { title: trimmed.slice(0, 255) } : {};
    const { data } = await vaiHttpClient.post<ConversationDto>('/conversations', payload);
    return data;
  },

  async getConversations(
    params: GetConversationsParams = {},
    signal?: AbortSignal,
  ): Promise<ConversationListResponseDto> {
    const trimmedSearch = params.search?.trim();
    const { data } = await vaiHttpClient.get<ConversationListResponseDto>('/conversations', {
      signal,
      params: {
        page: params.page ?? 1,
        pageSize: Math.min(params.pageSize ?? 20, 50),
        ...(trimmedSearch ? { search: trimmedSearch.slice(0, 200) } : {}),
        ...(params.isPinned !== undefined ? { isPinned: params.isPinned } : {}),
        isArchived: params.isArchived ?? false,
      },
    });
    return {
      ...data,
      items: data.items ?? [],
    };
  },

  async getConversationById(publicId: string, signal?: AbortSignal): Promise<ConversationDto> {
    const { data } = await vaiHttpClient.get<ConversationDto>(
      `/conversations/${encodeURIComponent(publicId)}`,
      {
        signal,
      },
    );
    return data;
  },

  async updateConversationTitle(publicId: string, title: string): Promise<ConversationDto> {
    const { data } = await vaiHttpClient.patch<ConversationDto>(
      `/conversations/${encodeURIComponent(publicId)}/title`,
      {
        title: title.trim().slice(0, 255),
      },
    );
    return data;
  },

  async updateConversationPin(publicId: string, isPinned: boolean): Promise<ConversationDto> {
    const { data } = await vaiHttpClient.patch<ConversationDto>(
      `/conversations/${encodeURIComponent(publicId)}/pin`,
      {
        isPinned,
      },
    );
    return data;
  },

  async updateConversationArchive(
    publicId: string,
    isArchived: boolean,
  ): Promise<ConversationDto> {
    const { data } = await vaiHttpClient.patch<ConversationDto>(
      `/conversations/${encodeURIComponent(publicId)}/archive`,
      {
        isArchived,
      },
    );
    return data;
  },

  async deleteConversation(publicId: string): Promise<void> {
    await vaiHttpClient.delete(`/conversations/${encodeURIComponent(publicId)}`);
  },

  async getMessages(
    publicId: string,
    params: GetMessagesParams = {},
    signal?: AbortSignal,
  ): Promise<MessageListResponseDto> {
    const { data } = await vaiHttpClient.get<MessageListResponseDto>(
      `/conversations/${encodeURIComponent(publicId)}/messages`,
      {
        signal,
        params: {
          pageSize: Math.min(params.pageSize ?? 30, 100),
          ...(params.beforeMessageId ? { beforeMessageId: params.beforeMessageId } : {}),
        },
      },
    );
    return {
      ...data,
      items: data.items ?? [],
    };
  },

  async sendMessage(publicId: string, content: string): Promise<CreateMessageResponseDto> {
    const { data } = await vaiHttpClient.post<CreateMessageResponseDto>(
      `/conversations/${encodeURIComponent(publicId)}/messages`,
      { content },
    );
    return data;
  },
};
