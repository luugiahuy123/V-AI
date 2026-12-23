import { APP_CONFIG } from '@/lib/config';
import { httpClient, performSingleFlightRefresh } from '@/lib/axios';
import { tokenStore } from '@/lib/tokenStore';
import { generateUuid } from '@/utils/uuid';

import type { SourceCitation } from '@/types';

export interface RealChatStreamRequest {
  conversationId?: string | null;
  agentId?: string | null;
  modelCode?: string | null;
  message: string;
  clientRequestId: string;
  isRegenerate?: boolean;
  attachments?: Array<{ name: string; size: number; fileType: string }>;
  knowledgeBaseIds?: string[];
}

export interface StreamUsagePayload {
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  estimatedCostVnd: number;
  usageAccuracy: string;
}

export interface RealChatStreamCallbacks {
  onRequestStarted?: (payload: {
    requestId: string;
    clientRequestId: string;
    providerCode: string;
    modelCode: string;
    externalModelId: string;
    budgetWarning?: string | null;
  }) => void;
  onConversationCreated?: (payload: {
    conversationId: string;
    title: string;
    agentId?: string | null;
    modelCode: string;
    createdAt: string;
  }) => void;
  onMessageCreated?: (payload: {
    userMessageId?: string | null;
    assistantMessageId: string;
    conversationId: string;
    createdAt: string;
  }) => void;
  onDelta?: (delta: string) => void;
  onRagStatus?: (payload: { status: string; sourcesCount: number; message?: string | null }) => void;
  onCitationsReady?: (payload: { requestId: string; messageId: string; citations: SourceCitation[] }) => void;
  onUsageUpdated?: (usage: StreamUsagePayload) => void;
  onCompleted?: (payload: {
    requestId: string;
    conversationId: string;
    messageId: string;
    status: string;
    latencyMs: number;
    usage?: StreamUsagePayload | null;
  }) => void;
  onCancelled?: (payload: {
    requestId: string;
    conversationId: string;
    messageId: string;
    status: string;
  }) => void;
  onFailed?: (payload: {
    requestId?: string | null;
    errorCode: string;
    message: string;
    retryable: boolean;
  }) => void;
}

export class ChatStreamHttpError extends Error {
  status: number;
  errorCode?: string;

  constructor(message: string, status: number, errorCode?: string) {
    super(message);
    this.name = 'ChatStreamHttpError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

function buildStreamHeaders(token: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
    'X-Requested-With': 'XMLHttpRequest',
    'X-Correlation-Id': generateUuid().replace(/-/g, ''),
  };

  if (token && !token.startsWith('mock-session-')) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

async function parseErrorResponse(response: Response): Promise<ChatStreamHttpError> {
  let message = `Yêu cầu AI thất bại (HTTP ${response.status}).`;
  let errorCode: string | undefined;

  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('json') || contentType.includes('problem+json')) {
      const json = (await response.json()) as {
        detail?: string;
        title?: string;
        errorCode?: string;
        errors?: Record<string, string[]>;
      };
      if (json.errors && Object.keys(json.errors).length > 0) {
        const entries = Object.entries(json.errors);
        const firstMsg = entries.flatMap(([, msgs]) => msgs).find(Boolean);
        const fieldSummary = entries
          .map(([field, msgs]) => `${field}: ${msgs.join('; ')}`)
          .join(' | ');
        if (firstMsg?.includes('The request field is required') || entries.some(([k]) => k.startsWith('$'))) {
          message = APP_CONFIG.isDevMode
            ? `Dữ liệu yêu cầu gửi lên máy chủ không đúng định dạng (${fieldSummary}).`
            : 'Dữ liệu yêu cầu gửi lên không hợp lệ. Vui lòng tải lại trang và thử lại.';
        } else {
          message = APP_CONFIG.isDevMode
            ? `${firstMsg || 'Dữ liệu yêu cầu không hợp lệ.'} (${fieldSummary})`
            : firstMsg || 'Dữ liệu yêu cầu không hợp lệ.';
        }
        errorCode = 'VALIDATION_ERROR';
      } else {
        message = json.detail || json.title || message;
        errorCode = json.errorCode;
      }
    } else {
      const text = (await response.text()).trim();
      if (text) message = text.slice(0, 300);
    }
  } catch {
    // Keep fallback status message
  }

  if (response.status === 401) {
    message = 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.';
    errorCode = 'UNAUTHORIZED';
  } else if (response.status === 403 && !errorCode) {
    errorCode = 'FORBIDDEN';
    if (message.startsWith('Yêu cầu AI thất bại')) {
      message = 'Bạn không có quyền sử dụng Trợ lý AI hoặc Kho tri thức đã chọn.';
    }
  } else if (response.status === 429 && !errorCode) {
    errorCode = 'RATE_OR_BUDGET_LIMIT';
  } else if (response.status === 503 && !errorCode) {
    errorCode = 'SERVICE_UNAVAILABLE';
  } else if (response.status >= 500 && !errorCode) {
    errorCode = 'PROVIDER_OR_SERVER_ERROR';
  }

  return new ChatStreamHttpError(message, response.status, errorCode);
}

function dispatchSseFrame(rawFrame: string, callbacks: RealChatStreamCallbacks): void {
  const lines = rawFrame.split(/\r?\n/);
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(':')) continue;
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return;
  const rawData = dataLines.join('\n');

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawData) as Record<string, unknown>;
  } catch {
    return;
  }

  switch (eventName) {
    case 'request.started':
      callbacks.onRequestStarted?.({
        requestId: String(parsed.requestId ?? ''),
        clientRequestId: String(parsed.clientRequestId ?? ''),
        providerCode: String(parsed.providerCode ?? 'OPENAI'),
        modelCode: String(parsed.modelCode ?? ''),
        externalModelId: String(parsed.externalModelId ?? ''),
        budgetWarning: typeof parsed.budgetWarning === 'string' ? parsed.budgetWarning : null,
      });
      break;
    case 'conversation.created':
      callbacks.onConversationCreated?.({
        conversationId: String(parsed.conversationId ?? ''),
        title: String(parsed.title ?? ''),
        agentId: typeof parsed.agentId === 'string' ? parsed.agentId : null,
        modelCode: String(parsed.modelCode ?? 'auto'),
        createdAt: String(parsed.createdAt ?? new Date().toISOString()),
      });
      break;
    case 'message.created':
      callbacks.onMessageCreated?.({
        userMessageId: typeof parsed.userMessageId === 'string' ? parsed.userMessageId : null,
        assistantMessageId: String(parsed.assistantMessageId ?? ''),
        conversationId: String(parsed.conversationId ?? ''),
        createdAt: String(parsed.createdAt ?? new Date().toISOString()),
      });
      break;
    case 'message.delta':
      if (typeof parsed.delta === 'string' && parsed.delta.length > 0) {
        callbacks.onDelta?.(parsed.delta);
      }
      break;
    case 'rag.status':
      callbacks.onRagStatus?.({
        status: String(parsed.status ?? ''),
        sourcesCount: Number(parsed.sourcesCount ?? 0),
        message: typeof parsed.message === 'string' ? parsed.message : null,
      });
      break;
    case 'citations.ready':
      callbacks.onCitationsReady?.({
        requestId: String(parsed.requestId ?? ''),
        messageId: String(parsed.messageId ?? ''),
        citations: Array.isArray(parsed.citations) ? (parsed.citations as SourceCitation[]) : [],
      });
      break;
    case 'usage.updated':
      callbacks.onUsageUpdated?.(parsed as unknown as StreamUsagePayload);
      break;
    case 'request.completed':
      callbacks.onCompleted?.({
        requestId: String(parsed.requestId ?? ''),
        conversationId: String(parsed.conversationId ?? ''),
        messageId: String(parsed.messageId ?? ''),
        status: String(parsed.status ?? 'Completed'),
        latencyMs: Number(parsed.latencyMs ?? 0),
        usage: (parsed.usage as StreamUsagePayload | null | undefined) ?? null,
      });
      break;
    case 'request.cancelled':
      callbacks.onCancelled?.({
        requestId: String(parsed.requestId ?? ''),
        conversationId: String(parsed.conversationId ?? ''),
        messageId: String(parsed.messageId ?? ''),
        status: String(parsed.status ?? 'Cancelled'),
      });
      break;
    case 'request.failed':
      callbacks.onFailed?.({
        requestId: typeof parsed.requestId === 'string' ? parsed.requestId : null,
        errorCode: String(parsed.errorCode ?? 'AI_STREAM_ERROR'),
        message: String(parsed.message ?? 'Không thể hoàn tất phản hồi AI.'),
        retryable: Boolean(parsed.retryable),
      });
      break;
    default:
      break;
  }
}

export const chatStreamService = {
  async streamChat(
    request: RealChatStreamRequest,
    callbacks: RealChatStreamCallbacks,
    signal?: AbortSignal,
  ): Promise<void> {
    const endpoint = `${APP_CONFIG.apiBaseUrl}/chat/stream`;
    const body = JSON.stringify(request);

    let response = await fetch(endpoint, {
      method: 'POST',
      headers: buildStreamHeaders(tokenStore.getAccessToken()),
      credentials: 'include',
      body,
      signal,
    });

    // Single-flight token refresh retry on 401 before stream starts
    if (response.status === 401 && !signal?.aborted) {
      const refreshed = await performSingleFlightRefresh();
      if (refreshed) {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: buildStreamHeaders(tokenStore.getAccessToken()),
          credentials: 'include',
          body,
          signal,
        });
      }
    }

    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    if (!response.body) {
      throw new ChatStreamHttpError('Máy chủ không trả về luồng SSE hợp lệ.', 502, 'EMPTY_STREAM');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // SSE events are delimited by double newline (\n\n or \r\n\r\n)
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          if (frame.trim()) {
            dispatchSseFrame(frame, callbacks);
          }
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) {
        dispatchSseFrame(buffer, callbacks);
      }
    } finally {
      reader.releaseLock();
    }
  },

  async cancelChatRequest(requestId: string): Promise<void> {
    if (!requestId) return;
    await httpClient.post(`/chat/${requestId}/cancel`);
  },
};
