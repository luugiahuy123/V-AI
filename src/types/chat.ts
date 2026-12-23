export type AttachmentFileType = 'PDF' | 'DOCX' | 'XLSX' | 'TXT' | 'PNG' | 'JPG';

export interface ChatAttachment {
  id: string;
  name: string;
  size: number;
  fileType: AttachmentFileType;
}

export interface SourceCitation {
  id: string;
  citationIndex?: number;
  documentId?: string | null;
  documentVersionId?: string | null;
  chunkId?: string | null;
  knowledgeBaseId?: string | null;
  documentTitle: string;
  knowledgeBaseName: string;
  versionNumber?: number | null;
  pageNumber?: number | null;
  section: string;
  sheetName?: string | null;
  rowRange?: string | null;
  lineRange?: string | null;
  snippet: string;
  relevanceScore: number;
  canDownload?: boolean;
  citationType?: string;
  tableId?: string | null;
  imageAssetId?: string | null;
  headingPath?: string | null;
  applicationId?: string | null;
  applicationName?: string | null;
  toolId?: string | null;
  toolName?: string | null;
  toolVersion?: number | null;
  executionId?: string | null;
  retrievedAt?: string | null;
  dataPeriod?: string | null;
  dataScopeLabel?: string | null;
  dataFreshness?: string | null;
  isMockData?: boolean;
}

export type MessageFeedback = 'like' | 'dislike' | null;

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  modelCode?: string;
  agentId?: string;
  attachments?: ChatAttachment[];
  citations?: SourceCitation[];
  toolCallName?: string;
  feedback?: MessageFeedback;
  isStreaming?: boolean;
  isStopped?: boolean;
  isError?: boolean;
  errorMessage?: string;
  inputTokens?: number;
  outputTokens?: number;
  ragStatusText?: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  agentId: string;
  modelCode: string;
  knowledgeBaseIds: string[];
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface SuggestedPromptItem {
  id: string;
  label: string;
  prompt: string;
  agentCode: string;
  category: string;
}
