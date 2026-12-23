import { httpClient } from '@/lib/axios';
import {
  type BackendPagedResponse,
  mapBackendPagedResult,
  toBackendQueryParams,
} from './apiMappers';
import type { ListQueryParams, PaginatedResult } from '@/types';

export interface BulkDocumentScope {
  selectionMode: 'Ids' | 'Filter';
  documentIds?: string[];
  excludedDocumentIds?: string[];
  knowledgeBaseId?: string;
  search?: string;
  status?: string;
  cloudApprovalStatus?: string;
}

export interface BulkCloudApprovalPreviewItem {
  documentId: string;
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  title: string;
  fileName: string;
  dataClassification: string;
  currentCloudApproval: string;
  indexingStatus: string;
  knowledgeBaseCloudAllowed: boolean;
  isEligible: boolean;
  isAlreadyApproved: boolean;
  hasSensitiveIndicators: boolean;
  ineligibleReason?: string | null;
}

export interface BulkCloudApprovalPreview {
  totalSelected: number;
  notApprovedCount: number;
  alreadyApprovedCount: number;
  eligibleCount: number;
  ineligibleCount: number;
  sensitiveOrNeedsReviewCount: number;
  knowledgeBaseNames: string[];
  classificationCounts: Record<string, number>;
  warnings: string[];
  items: BulkCloudApprovalPreviewItem[];
}

export interface BulkDocumentActionItemResult {
  documentId: string;
  documentTitle: string;
  status: 'Succeeded' | 'Skipped' | 'Failed' | string;
  previousState?: string | null;
  newState?: string | null;
  reason?: string | null;
}

export interface BulkDocumentActionResult {
  action: string;
  totalRequested: number;
  succeededCount: number;
  skippedCount: number;
  failedCount: number;
  results: BulkDocumentActionItemResult[];
}

export interface BulkStructureDocItem {
  documentId: string;
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  title: string;
  fileName: string;
  fileType: string;
  status: string;
  completenessLevel: string;
  isAnalyzed: boolean;
  hasStructureError: boolean;
  blockCount: number;
  tableCount: number;
  imageCount: number;
  unapprovedImageCount: number;
  imagesNeedingVisionCount: number;
  analyzedImageCount: number;
  sensitiveImageCount: number;
  needsSecurityReview: boolean;
  warningOrError?: string | null;
}

export interface BulkStructureAnalysisResult {
  totalDocuments: number;
  analyzedDocuments: number;
  unanalyzedDocuments: number;
  structureSucceededDocuments: number;
  structureErrorDocuments: number;
  totalExtractedBlocks: number;
  totalTables: number;
  totalImages: number;
  totalUnapprovedImages: number;
  totalImagesNeedingVision: number;
  totalAnalyzedImages: number;
  totalSensitiveOrReviewItems: number;
  warnings: string[];
  documents: BulkStructureDocItem[];
}

export interface BulkImageAsset {
  id: string;
  documentId: string;
  documentTitle: string;
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  moduleName?: string | null;
  featureName?: string | null;
  imageHash: string;
  originalFileName: string;
  category: string;
  cloudApprovalStatus: string;
  analysisStatus: string;
  isMarkedSensitive: boolean;
  skipProcessing: boolean;
  occurrenceCount: number;
  estimatedVisionTokens: number;
  estimatedVisionCostVnd: number;
  firstHeadingPath?: string | null;
  firstCaption?: string | null;
  latestSummary?: string | null;
}

export interface BulkCostDocItem {
  documentId: string;
  title: string;
  fileType: string;
  fileSizeBytes: number;
  estimatedChunks: number;
  estimatedTokens: number;
  imagesNeedingVision: number;
  estimatedEmbeddingCostVnd: number;
  estimatedVisionCostVnd: number;
  previousActualCostVnd: number;
  willBeSkipped: boolean;
  skipOrWarningReason?: string | null;
}

export interface BulkCostEstimateResult {
  totalDocuments: number;
  documentsToProcess: number;
  skippedUnchangedDocuments: number;
  totalFileSizeBytes: number;
  totalEstimatedTokens: number;
  totalEstimatedChunks: number;
  totalImagesNeedingVision: number;
  embeddingModelId: string;
  visionModelId: string;
  estimatedEmbeddingCostVnd: number;
  estimatedVisionCostVnd: number;
  previousActualCostVnd: number;
  totalNewEstimatedCostVnd: number;
  remainingSystemBudgetVnd: number;
  requestedMaxBudgetVnd?: number | null;
  exceedsRequestedBudget: boolean;
  exceedsSystemBudget: boolean;
  warnings: string[];
  documents: BulkCostDocItem[];
  totalImages?: number;
  approvedImagesCount?: number;
  unapprovedImagesCount?: number;
  eligibleImagesToApproveCount?: number;
  sensitiveImagesCount?: number;
  analyzedImagesCount?: number;
  failedVisionImagesCount?: number;
  estimatedSavingsVnd?: number;
}

export interface ProcessingBatchSummary {
  id: string;
  batchName: string;
  operationType: string;
  knowledgeBaseId?: string | null;
  knowledgeBaseName?: string | null;
  status: string;
  maxBudgetVnd?: number | null;
  estimatedCostVnd: number;
  actualCostVnd: number;
  totalDocuments: number;
  queuedCount: number;
  checkingStructureCount: number;
  awaitingApprovalCount: number;
  cloudApprovedCount: number;
  processingImagesCount: number;
  runningVisionCount: number;
  chunkingCount: number;
  embeddingCount: number;
  indexingCount: number;
  succeededCount: number;
  failedCount: number;
  skippedCount: number;
  progressPercent: number;
  createdByName: string;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  elapsedSeconds?: number | null;
  errorMessage?: string | null;
}

export interface ProcessingBatchItem {
  id: string;
  documentId: string;
  knowledgeBaseId: string;
  documentTitle: string;
  stage: string;
  previousStatus?: string | null;
  finalStatus?: string | null;
  indexingJobId?: string | null;
  retryCount: number;
  estimatedCostVnd: number;
  actualCostVnd: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  stageNotes?: string | null;
  processedAt?: string | null;
}

export interface ProcessingBatchDetail {
  batch: ProcessingBatchSummary;
  items: ProcessingBatchItem[];
}

export const bulkProcessingService = {
  async previewCloudApproval(scope: BulkDocumentScope): Promise<BulkCloudApprovalPreview> {
    const { data } = await httpClient.post<BulkCloudApprovalPreview>(
      '/documents/bulk/cloud-approval/preview',
      scope,
    );
    return data;
  },

  async approveCloud(payload: {
    scope: BulkDocumentScope;
    reason?: string;
    dataClassificationOverride?: string;
  }): Promise<BulkDocumentActionResult> {
    const { data } = await httpClient.post<BulkDocumentActionResult>(
      '/documents/bulk/cloud-approval',
      { ...payload, approved: true },
    );
    return data;
  },

  async revokeCloud(payload: {
    scope: BulkDocumentScope;
    reason?: string;
  }): Promise<BulkDocumentActionResult> {
    const { data } = await httpClient.post<BulkDocumentActionResult>(
      '/documents/bulk/cloud-approval/revoke',
      { ...payload, approved: false },
    );
    return data;
  },

  async analyzeStructure(payload: {
    scope: BulkDocumentScope;
    runLocalExtractionForUnparsed?: boolean;
  }): Promise<BulkStructureAnalysisResult> {
    const { data } = await httpClient.post<BulkStructureAnalysisResult>(
      '/documents/bulk/structure-analysis',
      payload,
      { timeout: 120_000 },
    );
    return data;
  },

  async queryImages(payload: {
    scope?: BulkDocumentScope;
    knowledgeBaseId?: string;
    documentId?: string;
    moduleName?: string;
    featureName?: string;
    category?: string;
    cloudApprovalStatus?: string;
    analysisStatus?: string;
    isMarkedSensitive?: boolean;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResult<BulkImageAsset>> {
    const { data } = await httpClient.post<BackendPagedResponse<BulkImageAsset>>(
      '/documents/bulk/images/query',
      payload,
    );
    return mapBackendPagedResult(data);
  },

  async executeImageApproval(payload: {
    imageAssetIds?: string[];
    filterScope?: {
      scope?: BulkDocumentScope;
      knowledgeBaseId?: string;
      documentId?: string;
      moduleName?: string;
      category?: string;
      cloudApprovalStatus?: string;
      analysisStatus?: string;
      isMarkedSensitive?: boolean;
    };
    action: 'Approve' | 'Revoke' | 'Skip' | 'Unskip' | 'MarkSensitive' | 'UnmarkSensitive';
    note?: string;
  }): Promise<BulkDocumentActionResult> {
    const { data } = await httpClient.post<BulkDocumentActionResult>(
      '/documents/bulk/images/approval',
      { imageAssetIds: payload.imageAssetIds ?? [], ...payload },
    );
    return data;
  },

  async startBulkVision(payload: {
    scope?: BulkDocumentScope;
    imageAssetIds?: string[];
    retryFailedOnly?: boolean;
    detailLevel?: string;
    maxBudgetVnd?: number;
    batchName?: string;
  }): Promise<ProcessingBatchDetail> {
    const { data } = await httpClient.post<ProcessingBatchDetail>(
      '/documents/bulk/vision',
      payload,
    );
    return data;
  },

  async estimateCost(payload: {
    scope: BulkDocumentScope;
    includeVisionForApprovedImages?: boolean;
    includeUnapprovedEligibleImagesForVision?: boolean;
    skipAlreadyIndexedUnchanged?: boolean;
    maxBudgetVnd?: number;
  }): Promise<BulkCostEstimateResult> {
    const { data } = await httpClient.post<BulkCostEstimateResult>(
      '/documents/bulk/cost-estimate',
      payload,
    );
    return data;
  },

  async startBulkIndexing(payload: {
    scope: BulkDocumentScope;
    skipAlreadyIndexedUnchanged?: boolean;
    forceReindex?: boolean;
    continueOnError?: boolean;
    maxBudgetVnd?: number;
    confirmBudgetOverride?: boolean;
    batchName?: string;
  }): Promise<ProcessingBatchDetail> {
    const { data } = await httpClient.post<ProcessingBatchDetail>(
      '/documents/bulk/indexing',
      payload,
    );
    return data;
  },

  async startFullProcessing(payload: {
    scope: BulkDocumentScope;
    batchName?: string;
    runStructureCheck?: boolean;
    approveEligibleCloud?: boolean;
    confirmCloudApprovalScope?: boolean;
    checkImages?: boolean;
    approveEligibleImages?: boolean;
    confirmImageApprovalScope?: boolean;
    confirmedApproveImageIds?: string[];
    runVisionIfNeeded?: boolean;
    runIndexing?: boolean;
    skipAlreadyIndexedUnchanged?: boolean;
    continueOnError?: boolean;
    maxBudgetVnd?: number;
    confirmBudgetOverride?: boolean;
  }): Promise<ProcessingBatchDetail> {
    const { data } = await httpClient.post<ProcessingBatchDetail>(
      '/documents/bulk/full-process',
      payload,
    );
    return data;
  },

  async archiveBulk(scope: BulkDocumentScope): Promise<BulkDocumentActionResult> {
    const { data } = await httpClient.post<BulkDocumentActionResult>(
      '/documents/bulk/archive',
      { scope, confirmed: true },
    );
    return data;
  },

  async deleteBulk(scope: BulkDocumentScope): Promise<BulkDocumentActionResult> {
    const { data } = await httpClient.post<BulkDocumentActionResult>(
      '/documents/bulk/delete',
      { scope, confirmed: true },
    );
    return data;
  },

  async getBatches(
    params: ListQueryParams & { knowledgeBaseId?: string } = {},
  ): Promise<PaginatedResult<ProcessingBatchSummary>> {
    const query: Record<string, unknown> = toBackendQueryParams(params);
    if (params.knowledgeBaseId && params.knowledgeBaseId !== 'all') {
      query.knowledgeBaseId = params.knowledgeBaseId;
    }
    const { data } = await httpClient.get<BackendPagedResponse<ProcessingBatchSummary>>(
      '/documents/bulk/batches',
      { params: query },
    );
    return mapBackendPagedResult(data);
  },

  async getBatchDetail(batchId: string): Promise<ProcessingBatchDetail> {
    const { data } = await httpClient.get<ProcessingBatchDetail>(
      `/documents/bulk/batches/${batchId}`,
    );
    return data;
  },

  async getBatchProgress(batchId: string): Promise<ProcessingBatchSummary> {
    const { data } = await httpClient.get<ProcessingBatchSummary>(
      `/documents/bulk/batches/${batchId}/progress`,
    );
    return data;
  },

  async retryFailed(batchId: string): Promise<ProcessingBatchDetail> {
    const { data } = await httpClient.post<ProcessingBatchDetail>(
      `/documents/bulk/batches/${batchId}/retry-failed`,
    );
    return data;
  },

  async cancelPending(batchId: string): Promise<ProcessingBatchDetail> {
    const { data } = await httpClient.post<ProcessingBatchDetail>(
      `/documents/bulk/batches/${batchId}/cancel`,
    );
    return data;
  },
};
