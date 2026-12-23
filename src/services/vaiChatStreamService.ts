import { APP_CONFIG } from '@/lib/config';
import { performSingleFlightAppExchange, vaiHttpClient } from '@/lib/axios';
import type { ConversationTurnLimitDto } from '@/services/conversationService';

export interface VaiChatStreamRequest {
  conversationPublicId: string | null;
  agentPublicId?: string | null;
  clientRequestId: string;
  content: string;
}

export interface VaiChatRetryRequest {
  conversationPublicId: string;
  assistantMessageId: number;
  clientRequestId: string;
}

export type ChatCancelStatus = 'Cancelled' | 'AlreadyCompleted' | 'Cancelling' | 'NotFound';

export interface VaiChatCancelRequest {
  conversationPublicId: string | null;
  clientRequestId: string;
}

export interface VaiChatCancelResponse {
  clientRequestId: string;
  conversationPublicId: string | null;
  status: ChatCancelStatus | string;
  lockReleased: boolean;
  canSendNextMessage: boolean;
  retryAfterMs: number | null;
  message: string | null;
}

export interface RequestStartedEvent {
  requestId: string;
  conversationPublicId: string | null;
  isRetry?: boolean;
}

export interface ConversationCreatedEvent {
  requestId: string;
  conversationPublicId: string;
  title: string;
  createdAt: string;
  agentPublicId?: string | null;
  agentCode?: string | null;
  agentName?: string | null;
  agentIcon?: string | null;
}

export interface MessageStartedEvent {
  requestId: string;
  conversationPublicId: string;
  userMessageId: number;
  assistantMessageId: number;
  isRetry?: boolean;
}

export interface MessageDeltaEvent {
  requestId: string;
  conversationPublicId: string;
  messageId: number;
  content: string;
}

export interface MessageCompletedEvent {
  requestId: string;
  conversationPublicId: string;
  messageId: number;
  status: string;
  isRetry?: boolean;
  usage?: {
    inputTokens?: number | null;
    outputTokens?: number | null;
    totalTokens?: number | null;
  } | null;
}

export interface RequestCompletedEvent {
  requestId: string;
  conversationPublicId: string;
  messageId: number;
  isRetry?: boolean;
  turnLimit?: ConversationTurnLimitDto | null;
}

export interface RequestFailedEvent {
  requestId: string;
  conversationPublicId: string | null;
  messageId: number | null;
  errorCode: string;
  canRetry?: boolean;
  interruptionMessage?: string | null;
  message: string;
}

export interface RequestCancelledEvent {
  requestId: string;
  conversationPublicId: string | null;
  messageId: number | null;
}

export interface VaiChatStreamCallbacks {
  onRequestStarted?: (payload: RequestStartedEvent) => void;
  onConversationCreated?: (payload: ConversationCreatedEvent) => void;
  onMessageStarted?: (payload: MessageStartedEvent) => void;
  onMessageDelta?: (payload: MessageDeltaEvent) => void;
  onMessageCompleted?: (payload: MessageCompletedEvent) => void;
  onRequestCompleted?: (payload: RequestCompletedEvent) => void;
  onRequestFailed?: (payload: RequestFailedEvent) => void;
  onRequestCancelled?: (payload: RequestCancelledEvent) => void;
  onUnexpectedEnd?: () => void;
}

export class VaiChatStreamError extends Error {
  status?: number;
  errorCode?: string;
  isAuthExpired: boolean;
  isNetworkError: boolean;
  maxTurns?: number | null;
  usedTurns?: number | null;
  remainingTurns?: number | null;

  constructor(
    message: string,
    options: {
      status?: number;
      errorCode?: string;
      isAuthExpired?: boolean;
      isNetworkError?: boolean;
      maxTurns?: number | null;
      usedTurns?: number | null;
      remainingTurns?: number | null;
    } = {},
  ) {
    super(message);
    this.name = 'VaiChatStreamError';
    this.status = options.status;
    this.errorCode = options.errorCode;
    this.isAuthExpired = Boolean(options.isAuthExpired);
    this.isNetworkError = Boolean(options.isNetworkError);
    this.maxTurns = options.maxTurns;
    this.usedTurns = options.usedTurns;
    this.remainingTurns = options.remainingTurns;
  }
}

const STREAM_ERROR_MESSAGES: Record<string, string> = {
  AI_NOT_READY: 'Trợ lý AI hiện chưa sẵn sàng. Vui lòng thử lại sau.',
  AI_NOT_CONFIGURED: 'Hệ thống AI chưa được thiết lập. Vui lòng liên hệ quản trị viên.',
  CHAT_STREAM_REQUIRED: 'Yêu cầu cần sử dụng luồng trò chuyện trực tuyến.',
  DUPLICATE_REQUEST: 'Yêu cầu này đã được gửi trước đó. Đang đồng bộ lại dữ liệu.',
  REQUEST_ALREADY_PROCESSING: 'Một yêu cầu khác đang được xử lý. Vui lòng chờ hoàn tất.',
  PROVIDER_TIMEOUT: 'Trợ lý AI phản hồi quá thời gian. Vui lòng thử lại sau.',
  PROVIDER_UNAVAILABLE: 'Trợ lý AI tạm thời không khả dụng. Vui lòng thử lại sau.',
  PROVIDER_RATE_LIMITED: 'Hệ thống AI đang quá tải yêu cầu. Vui lòng chờ giây lát và thử lại.',
  PROVIDER_QUOTA_EXCEEDED: 'Dịch vụ AI tạm thời đạt giới hạn sử dụng. Vui lòng liên hệ quản trị viên.',
  CONVERSATION_ARCHIVED: 'Cuộc trò chuyện đang được lưu trữ, cần khôi phục trước khi gửi tin nhắn.',
  CONVERSATION_TURN_LIMIT_REACHED:
    'Cuộc trò chuyện đã đạt giới hạn. Vui lòng tạo cuộc trò chuyện mới để tiếp tục.',
  MESSAGE_TOO_LONG: 'Nội dung tin nhắn vượt quá độ dài tối đa cho phép (20.000 ký tự).',
  MESSAGE_NOT_FOUND:
    'Không tìm thấy câu trả lời cần hỏi lại. Đang đồng bộ lại nội dung cuộc trò chuyện.',
  MESSAGE_NOT_RETRYABLE:
    'Câu trả lời này hiện không thể hỏi lại. Đang đồng bộ lại trạng thái mới nhất.',
  ORIGINAL_QUESTION_NOT_FOUND:
    'Không tìm thấy câu hỏi gốc tương ứng để yêu cầu V-AI trả lời lại.',
  STREAM_INTERRUPTED_SERVER_RESTART:
    'Câu trả lời đã bị gián đoạn. Bạn có thể yêu cầu V-AI trả lời lại câu hỏi này.',
  REQUEST_CANCELLED: 'Đã dừng câu trả lời.',
  AGENT_NOT_FOUND:
    'Trợ lý AI không tồn tại hoặc đã bị xóa. Vui lòng chọn trợ lý khác hoặc tạo cuộc trò chuyện mới.',
  AGENT_DISABLED:
    'Trợ lý AI này hiện đang tạm ngừng hoạt động. Vui lòng tạo cuộc trò chuyện mới với trợ lý khác.',
  AGENT_ACCESS_DENIED:
    'Bạn không có quyền sử dụng trợ lý AI này. Vui lòng liên hệ quản trị viên hoặc tạo cuộc trò chuyện mới.',
  AGENT_MISMATCH_CONVERSATION:
    'Cuộc trò chuyện này đã gắn với một trợ lý AI khác. Vui lòng tạo cuộc trò chuyện mới để đổi trợ lý.',
  EMBEDDING_SERVICE_UNAVAILABLE:
    'Dịch vụ phân tích ngữ nghĩa kiến thức tạm thời gián đoạn. Vui lòng thử lại sau ít phút.',
  QDRANT_SERVICE_UNAVAILABLE:
    'Kho tìm kiếm kiến thức tạm thời không khả dụng. Vui lòng thử lại sau ít phút.',
};

export const AGENT_BLOCKING_ERROR_CODES = new Set([
  'AGENT_NOT_FOUND',
  'AGENT_DISABLED',
  'AGENT_ACCESS_DENIED',
  'AGENT_MISMATCH_CONVERSATION',
]);

export function mapChatErrorMessage(
  errorCode?: string | null,
  status?: number,
  backendMessage?: string | null,
): string {
  if (errorCode && STREAM_ERROR_MESSAGES[errorCode]) {
    return STREAM_ERROR_MESSAGES[errorCode];
  }

  switch (status) {
    case 400:
      return backendMessage?.trim() || 'Dữ liệu tin nhắn không hợp lệ.';
    case 401:
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 403:
      return backendMessage?.trim() || 'Bạn không có quyền sử dụng chức năng trò chuyện AI.';
    case 404:
      return 'Cuộc trò chuyện không tồn tại hoặc đã bị xóa.';
    case 409:
      return backendMessage?.trim() || 'Yêu cầu đang xung đột với trạng thái hiện tại của cuộc trò chuyện.';
    case 429:
      return 'Bạn đang gửi yêu cầu quá nhanh hoặc hệ thống đang bận. Vui lòng thử lại sau.';
    case 502:
    case 503:
    case 504:
      return 'Trợ lý AI tạm thời gặp gián đoạn. Vui lòng thử lại sau.';
    default:
      return backendMessage?.trim() || 'Trợ lý AI gặp gián đoạn khi trả lời. Vui lòng thử lại sau.';
  }
}

interface ParsedErrorBody {
  errorCode?: string;
  message?: string;
  maxTurns?: number | null;
  usedTurns?: number | null;
  remainingTurns?: number | null;
}

async function readErrorBody(response: Response): Promise<ParsedErrorBody> {
  try {
    const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
    if (contentType.includes('json') || contentType.includes('problem+json')) {
      const json = (await response.json()) as {
        errorCode?: unknown;
        message?: unknown;
        detail?: unknown;
        title?: unknown;
        maxTurns?: unknown;
        usedTurns?: unknown;
        remainingTurns?: unknown;
        errors?: Record<string, string[]>;
      };
      const firstValidationMsg = json.errors
        ? Object.values(json.errors).flat().find((item) => typeof item === 'string' && item.trim())
        : undefined;
      return {
        errorCode: typeof json.errorCode === 'string' ? json.errorCode : undefined,
        message:
          (typeof json.message === 'string' && json.message) ||
          (typeof json.detail === 'string' && json.detail) ||
          firstValidationMsg ||
          (typeof json.title === 'string' && json.title) ||
          undefined,
        maxTurns: toNumberOrNull(json.maxTurns),
        usedTurns: toNumberOrNull(json.usedTurns),
        remainingTurns: toNumberOrNull(json.remainingTurns),
      };
    }

    const text = (await response.text()).trim();
    if (text) {
      return { message: text.slice(0, 300) };
    }
  } catch {
    // Ignore parse error and fall back to status message
  }
  return {};
}

function toNumberOrNull(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function parseTurnLimit(raw: unknown): ConversationTurnLimitDto | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.isEnabled !== 'boolean') return null;
  return {
    isEnabled: obj.isEnabled,
    maxTurns: toNumberOrNull(obj.maxTurns),
    usedTurns: toNumberOrNull(obj.usedTurns),
    remainingTurns: toNumberOrNull(obj.remainingTurns),
    shouldWarn: Boolean(obj.shouldWarn),
    isLimitReached: Boolean(obj.isLimitReached),
  };
}

type DispatchResult = 'terminal' | 'continue';

function dispatchSseFrame(rawFrame: string, callbacks: VaiChatStreamCallbacks): DispatchResult {
  const lines = rawFrame.split(/\r?\n/);
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(':')) continue;
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      const rawValue = line.slice(5);
      // Theo chuẩn SSE: chỉ bỏ tối đa 1 khoảng trắng ngay sau "data:", giữ nguyên nội dung phía sau
      dataLines.push(rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue);
    }
  }

  if (dataLines.length === 0) return 'continue';

  const rawData = dataLines.join('\n');
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawData) as Record<string, unknown>;
  } catch {
    return 'continue';
  }

  switch (eventName) {
    case 'request.started':
      callbacks.onRequestStarted?.({
        requestId: String(parsed.requestId ?? ''),
        conversationPublicId:
          typeof parsed.conversationPublicId === 'string' ? parsed.conversationPublicId : null,
        isRetry: typeof parsed.isRetry === 'boolean' ? parsed.isRetry : undefined,
      });
      return 'continue';

    case 'conversation.created':
      callbacks.onConversationCreated?.({
        requestId: String(parsed.requestId ?? ''),
        conversationPublicId: String(parsed.conversationPublicId ?? ''),
        title: String(parsed.title ?? 'Cuộc trò chuyện mới'),
        createdAt: String(parsed.createdAt ?? new Date().toISOString()),
        agentPublicId:
          typeof parsed.agentPublicId === 'string' && parsed.agentPublicId.trim()
            ? parsed.agentPublicId
            : null,
        agentCode: typeof parsed.agentCode === 'string' ? parsed.agentCode : null,
        agentName: typeof parsed.agentName === 'string' ? parsed.agentName : null,
        agentIcon: typeof parsed.agentIcon === 'string' ? parsed.agentIcon : null,
      });
      return 'continue';

    case 'message.started':
      callbacks.onMessageStarted?.({
        requestId: String(parsed.requestId ?? ''),
        conversationPublicId: String(parsed.conversationPublicId ?? ''),
        userMessageId: toNumberOrNull(parsed.userMessageId) ?? 0,
        assistantMessageId: toNumberOrNull(parsed.assistantMessageId) ?? 0,
        isRetry: typeof parsed.isRetry === 'boolean' ? parsed.isRetry : undefined,
      });
      return 'continue';

    case 'message.delta':
      if (typeof parsed.content === 'string' && parsed.content.length > 0) {
        callbacks.onMessageDelta?.({
          requestId: String(parsed.requestId ?? ''),
          conversationPublicId: String(parsed.conversationPublicId ?? ''),
          messageId: toNumberOrNull(parsed.messageId) ?? 0,
          content: parsed.content,
        });
      }
      return 'continue';

    case 'message.completed':
      callbacks.onMessageCompleted?.({
        requestId: String(parsed.requestId ?? ''),
        conversationPublicId: String(parsed.conversationPublicId ?? ''),
        messageId: toNumberOrNull(parsed.messageId) ?? 0,
        status: String(parsed.status ?? 'Completed'),
        isRetry: typeof parsed.isRetry === 'boolean' ? parsed.isRetry : undefined,
        usage: (parsed.usage as MessageCompletedEvent['usage']) ?? null,
      });
      return 'continue';

    case 'request.completed':
      callbacks.onRequestCompleted?.({
        requestId: String(parsed.requestId ?? ''),
        conversationPublicId: String(parsed.conversationPublicId ?? ''),
        messageId: toNumberOrNull(parsed.messageId) ?? 0,
        isRetry: typeof parsed.isRetry === 'boolean' ? parsed.isRetry : undefined,
        turnLimit: parseTurnLimit(parsed.turnLimit),
      });
      return 'terminal';

    case 'request.failed': {
      const errorCode = String(parsed.errorCode ?? 'AI_STREAM_ERROR');
      const rawMessage = typeof parsed.message === 'string' ? parsed.message : null;
      const canRetry = typeof parsed.canRetry === 'boolean' ? parsed.canRetry : undefined;
      const interruptionMessage =
        typeof parsed.interruptionMessage === 'string' && parsed.interruptionMessage.trim()
          ? parsed.interruptionMessage.trim()
          : null;
      callbacks.onRequestFailed?.({
        requestId: String(parsed.requestId ?? ''),
        conversationPublicId:
          typeof parsed.conversationPublicId === 'string' ? parsed.conversationPublicId : null,
        messageId: toNumberOrNull(parsed.messageId),
        errorCode,
        canRetry,
        interruptionMessage,
        message: mapChatErrorMessage(errorCode, undefined, rawMessage),
      });
      return 'terminal';
    }

    case 'request.cancelled':
      callbacks.onRequestCancelled?.({
        requestId: String(parsed.requestId ?? ''),
        conversationPublicId:
          typeof parsed.conversationPublicId === 'string' ? parsed.conversationPublicId : null,
        messageId: toNumberOrNull(parsed.messageId),
      });
      return 'terminal';

    default:
      return 'continue';
  }
}

async function executeSseStream(
  endpoint: string,
  payload: unknown,
  callbacks: VaiChatStreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const requestInit: RequestInit = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      'X-Requested-With': 'XMLHttpRequest',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
    signal,
  };

  let response: Response;
  try {
    response = await fetch(endpoint, requestInit);
  } catch (err) {
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      throw err;
    }
    throw new VaiChatStreamError(
      'Không thể kết nối đến máy chủ V-AI. Vui lòng kiểm tra mạng và thử lại.',
      { isNetworkError: true },
    );
  }

  // Tự động khôi phục session cookie dùng chung nếu bị app khác ghi đè applicationCode
  if (response.status === 403 && !signal?.aborted) {
    const cloned = response.clone();
    const body = await readErrorBody(cloned);
    if (!body.errorCode) {
      const exchanged = await performSingleFlightAppExchange();
      if (exchanged) {
        response = await fetch(endpoint, requestInit);
      }
    } else {
      throw new VaiChatStreamError(mapChatErrorMessage(body.errorCode, 403, body.message), {
        status: 403,
        errorCode: body.errorCode,
      });
    }
  }

  if (!response.ok) {
    const body = await readErrorBody(response);
    throw new VaiChatStreamError(
      mapChatErrorMessage(body.errorCode, response.status, body.message),
      {
        status: response.status,
        errorCode: body.errorCode,
        isAuthExpired: response.status === 401,
        maxTurns: body.maxTurns,
        usedTurns: body.usedTurns,
        remainingTurns: body.remainingTurns,
      },
    );
  }

  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  if (!contentType.includes('text/event-stream')) {
    const body = await readErrorBody(response);
    // Stream/Retry có thể trả HTTP 200 dạng JSON chứa errorCode REQUEST_CANCELLED khi đã hủy trước khi Streaming
    if (body.errorCode === 'REQUEST_CANCELLED') {
      callbacks.onRequestCancelled?.({
        requestId: '',
        conversationPublicId: null,
        messageId: null,
      });
      return;
    }
    throw new VaiChatStreamError(
      mapChatErrorMessage(body.errorCode, response.status, body.message),
      {
        status: response.status,
        errorCode: body.errorCode,
      },
    );
  }

  if (!response.body) {
    throw new VaiChatStreamError('Máy chủ không trả về luồng dữ liệu hợp lệ.', {
      status: 502,
      errorCode: 'EMPTY_STREAM',
    });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let receivedTerminalEvent = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        if (!frame.trim()) continue;
        const result = dispatchSseFrame(frame, callbacks);
        if (result === 'terminal') {
          receivedTerminalEvent = true;
        }
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const result = dispatchSseFrame(buffer, callbacks);
      if (result === 'terminal') {
        receivedTerminalEvent = true;
      }
    }

    if (!receivedTerminalEvent && !signal?.aborted) {
      callbacks.onUnexpectedEnd?.();
    }
  } finally {
    reader.releaseLock();
  }
}

export const vaiChatStreamService = {
  async streamChat(
    request: VaiChatStreamRequest,
    callbacks: VaiChatStreamCallbacks,
    signal?: AbortSignal,
  ): Promise<void> {
    await executeSseStream(`${APP_CONFIG.apiBaseUrl}/chat/stream`, request, callbacks, signal);
  },

  async retryChat(
    request: VaiChatRetryRequest,
    callbacks: VaiChatStreamCallbacks,
    signal?: AbortSignal,
  ): Promise<void> {
    await executeSseStream(`${APP_CONFIG.apiBaseUrl}/chat/retry`, request, callbacks, signal);
  },

  async cancelChat(
    request: VaiChatCancelRequest,
    timeoutMs = 10_000,
  ): Promise<VaiChatCancelResponse> {
    const res = await vaiHttpClient.post<VaiChatCancelResponse>('/chat/cancel', request, {
      timeout: timeoutMs,
    });
    const data = res.data;
    return {
      clientRequestId: data?.clientRequestId ?? request.clientRequestId,
      conversationPublicId: data?.conversationPublicId ?? request.conversationPublicId,
      status: data?.status ?? 'NotFound',
      lockReleased: Boolean(data?.lockReleased),
      canSendNextMessage: Boolean(data?.canSendNextMessage),
      retryAfterMs: typeof data?.retryAfterMs === 'number' ? data.retryAfterMs : null,
      message: typeof data?.message === 'string' && data.message.trim() ? data.message.trim() : null,
    };
  },
};
