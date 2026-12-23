import { httpClient } from '@/lib/axios';

export interface DocumentInspectionOverviewDto {
  documentId: string;
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  status: string;
  completenessLevel: string;
  activeIndexGeneration: number;
  documentCloudApproval: string;
  imageCloudApproval: string;
  knowledgeBaseCloudAllowed: boolean;
  dataClassification: string;
  totalBlocks: number;
  totalParagraphs: number;
  totalTables: number;
  totalTableRows: number;
  totalImageAssets: number;
  totalImageOccurrences: number;
  uniqueImages: number;
  inlineButtonIconCount: number;
  screenshotCount: number;
  mediumUiCount: number;
  decorativeCount: number;
  analyzedImages: number;
  approvedImages: number;
  pendingImages: number;
  skippedImages: number;
  sensitiveImages: number;
  failedImages: number;
  textChunks: number;
  tableChunks: number;
  imageDescriptionChunks: number;
  estimatedVisionCostVnd: number;
  actualVisionCostVnd: number;
  estimatedReindexEmbeddingCostVnd: number;
  actualEmbeddingCostVnd: number;
}

export interface DocumentBlockItemDto {
  id: string;
  blockOrder: number;
  blockType: string;
  headingPath?: string | null;
  sectionTitle?: string | null;
  contentText: string;
  tableId?: string | null;
  imageAssetId?: string | null;
  sourceLocation?: string | null;
}

export interface DocumentTableItemDto {
  id: string;
  tableOrder: number;
  parentTableId?: string | null;
  title?: string | null;
  headingPath?: string | null;
  sectionTitle?: string | null;
  rowCount: number;
  columnCount: number;
  hasMergedCells: boolean;
  hasNestedTables: boolean;
  headers: string[];
  rows: string[][];
  headerAwareText: string;
}

export interface DocumentImageAssetItemDto {
  id: string;
  imageHash: string;
  originalFileName: string;
  mimeType: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  category: string;
  cloudApprovalStatus: string;
  isMarkedSensitive: boolean;
  skipProcessing: boolean;
  analysisStatus: string;
  occurrenceCount: number;
  estimatedVisionTokens: number;
  estimatedVisionCostVnd: number;
  actualVisionCostVnd: number;
  firstHeadingPath?: string | null;
  firstSectionTitle?: string | null;
  firstCaption?: string | null;
  latestSummary?: string | null;
  latestExtractedText?: string | null;
  latestStructuredJson?: string | null;
}

export interface DocumentChunkItemDto {
  id: string;
  chunkIndex: number;
  chunkType: string;
  indexGeneration: number;
  processingVersion: string;
  headingPath?: string | null;
  sectionHeading?: string | null;
  tableId?: string | null;
  rowRange?: string | null;
  tokenCount: number;
  isActive: boolean;
  chunkText: string;
}

export interface DocumentInspectionDto {
  overview: DocumentInspectionOverviewDto;
  blocks: DocumentBlockItemDto[];
  tables: DocumentTableItemDto[];
  images: DocumentImageAssetItemDto[];
  chunks: DocumentChunkItemDto[];
  versions: Array<{
    id: string;
    versionNumber: number;
    fileName: string;
    fileSizeBytes: number;
    status: string;
    chunkCount: number;
    isActive: boolean;
    createdAt: string;
  }>;
  jobs: Array<{
    id: string;
    status: string;
    totalChunks: number;
    processedChunks: number;
    failedChunks: number;
    estimatedCostVnd: number;
    actualCostVnd: number;
    startedAt: string;
    completedAt?: string | null;
  }>;
}

export interface AnalyzeImagesResultDto {
  requestedCount: number;
  analyzedCount: number;
  cacheHitCount: number;
  skippedOrBlockedCount: number;
  failedCount: number;
  totalActualCostVnd: number;
  messages: string[];
}

export interface SafeReprocessResultDto {
  documentId: string;
  previousGeneration: number;
  activeGeneration: number;
  switchedGeneration: boolean;
  completenessLevel: string;
  generatedChunks: number;
  textAndProcedureChunks: number;
  tableChunks: number;
  imageDescriptionChunks: number;
  upsertedVectors: number;
  actualEmbeddingCostVnd: number;
  message: string;
}

export interface BulkVisionJobStatusDto {
  jobId: string;
  documentId: string;
  status: 'Idle' | 'Running' | 'Completed' | 'Cancelled' | 'Failed';
  totalApprovedImages: number;
  pendingImages: number;
  processingImages: number;
  analyzedImages: number;
  failedImages: number;
  cacheHits: number;
  progressPercent: number;
  estimatedCostVnd: number;
  actualCostVnd: number;
  concurrencyLimit: number;
  startedAt?: string | null;
  completedAt?: string | null;
  recentMessages: string[];
}

export const multimodalDocumentService = {
  async getInspection(documentId: string): Promise<DocumentInspectionDto> {
    const { data } = await httpClient.get<DocumentInspectionDto>(`/documents/${documentId}/inspection`);
    return data;
  },

  async previewExtract(documentId: string): Promise<DocumentInspectionDto> {
    const { data } = await httpClient.post<DocumentInspectionDto>(`/documents/${documentId}/preview-extract`);
    return data;
  },

  async updateImageApproval(
    documentId: string,
    payload: { imageAssetIds: string[]; action: string; note?: string },
  ): Promise<DocumentInspectionOverviewDto> {
    const { data } = await httpClient.post<DocumentInspectionOverviewDto>(
      `/documents/${documentId}/images/approval`,
      payload,
    );
    return data;
  },

  async analyzeApprovedImages(
    documentId: string,
    payload: { imageAssetIds?: string[]; detailLevel?: string; maxImages?: number },
  ): Promise<AnalyzeImagesResultDto> {
    const { data } = await httpClient.post<AnalyzeImagesResultDto>(
      `/documents/${documentId}/images/analyze`,
      payload,
    );
    return data;
  },

  async reprocessSafe(
    documentId: string,
    payload: {
      extractText?: boolean;
      extractTables?: boolean;
      extractImages?: boolean;
      embedTextAndTables?: boolean;
      embedImageAnalyses?: boolean;
    },
  ): Promise<SafeReprocessResultDto> {
    const { data } = await httpClient.post<SafeReprocessResultDto>(
      `/documents/${documentId}/reprocess-safe`,
      payload,
    );
    return data;
  },

  async rollbackGeneration(documentId: string, targetGeneration: number): Promise<SafeReprocessResultDto> {
    const { data } = await httpClient.post<SafeReprocessResultDto>(
      `/documents/${documentId}/rollback-generation`,
      { targetGeneration },
    );
    return data;
  },

  async startBulkVisionJob(
    documentId: string,
    payload: { imageAssetIds?: string[]; detailLevel?: string; concurrencyLimit?: number; retryFailed?: boolean },
  ): Promise<BulkVisionJobStatusDto> {
    const { data } = await httpClient.post<BulkVisionJobStatusDto>(
      `/documents/${documentId}/images/bulk-analyze/start`,
      payload,
    );
    return data;
  },

  async getBulkVisionJobStatus(documentId: string): Promise<BulkVisionJobStatusDto> {
    const { data } = await httpClient.get<BulkVisionJobStatusDto>(
      `/documents/${documentId}/images/bulk-analyze/status`,
    );
    return data;
  },

  async cancelBulkVisionJob(documentId: string): Promise<BulkVisionJobStatusDto> {
    const { data } = await httpClient.post<BulkVisionJobStatusDto>(
      `/documents/${documentId}/images/bulk-analyze/cancel`,
    );
    return data;
  },

  async resumeBulkVisionJob(
    documentId: string,
    payload?: { detailLevel?: string; concurrencyLimit?: number; retryFailed?: boolean },
  ): Promise<BulkVisionJobStatusDto> {
    const { data } = await httpClient.post<BulkVisionJobStatusDto>(
      `/documents/${documentId}/images/bulk-analyze/resume`,
      payload ?? { detailLevel: 'auto', concurrencyLimit: 2, retryFailed: true },
    );
    return data;
  },

  /**
   * Fetches original document image bytes via authenticated httpClient (never exposes JWT in URL).
   */
  async fetchAuthorizedImageBlob(imageAssetId: string): Promise<Blob> {
    const { data } = await httpClient.get<Blob>(`/document-images/${imageAssetId}`, {
      responseType: 'blob',
    });
    return data;
  },
};
