import { httpClient } from '@/lib/axios';
import {
  type BackendPagedResponse,
  mapBackendPagedResult,
  toBackendQueryParams,
} from './apiMappers';
import type { ListQueryParams, PaginatedResult } from '@/types';

export interface ImportBatchSummary {
  id: string;
  knowledgeBaseId: string;
  knowledgeBaseName: string;
  batchName: string;
  sourceType: 'MultiFile' | 'ZipArchive' | string;
  originalArchiveFileName?: string | null;
  duplicateStrategy: 'UpdateByKnowledgeId' | 'SkipAndEnrichAssets' | 'Skip' | 'NewVersion' | 'Replace' | string;
  defaultDataClassification: string;
  autoEnqueueIndexing: boolean;
  status: string;
  totalFiles: number;
  validFiles: number;
  selectedFiles: number;
  succeededFiles: number;
  failedFiles: number;
  skippedFiles: number;
  duplicateFiles: number;
  totalChunks: number;
  totalImages: number;
  totalTokens: number;
  estimatedCostVnd: number;
  actualCostVnd: number;
  createdByName: string;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  errorMessage?: string | null;
  mappedImagesCount?: number;
  unmappedImagesCount?: number;
  existingImagesCount?: number;
  newImagesToAddCount?: number;
  metadataFilesCount?: number;
  newDocumentsCount?: number;
  updatedDocumentsCount?: number;
  unchangedDocumentsCount?: number;
  conflictDocumentsCount?: number;
}

export interface ImportBatchItem {
  id: string;
  relativePath: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  contentHash?: string | null;
  category:
    | 'Document'
    | 'ImageAsset'
    | 'MetadataFile'
    | 'ReadmeFile'
    | 'TestFile'
    | 'Unsupported'
    | 'Blocked'
    | string;
  isSelected: boolean;
  isDuplicate: boolean;
  existingDocumentId?: string | null;
  createdDocumentId?: string | null;
  createdDocumentVersionId?: string | null;
  indexingJobId?: string | null;
  parsedMetadataJson?: string | null;
  referencedImagePathsJson?: string | null;
  status: string;
  retryCount: number;
  chunkCount: number;
  imageCount: number;
  tokenCount: number;
  estimatedCostVnd: number;
  actualCostVnd: number;
  errorCode?: string | null;
  errorMessage?: string | null;
  processedAt?: string | null;
  linkedDocumentTitle?: string | null;
  linkedSectionTitle?: string | null;
  mappingStatus?: 'Mapped' | 'AlreadyLinked' | 'Unmapped' | string | null;
  knowledgeId?: string | null;
  updateAction?: 'New' | 'Update' | 'Unchanged' | 'Conflict' | string | null;
}

export interface ImportBatchDetail {
  batch: ImportBatchSummary;
  items: ImportBatchItem[];
  warnings: string[];
}

export interface ImportBatchProgress {
  batchId: string;
  status: string;
  progressPercent: number;
  selectedFiles: number;
  succeededFiles: number;
  processingFiles: number;
  queuedFiles: number;
  failedFiles: number;
  skippedFiles: number;
  duplicateFiles: number;
  totalChunks: number;
  totalImages: number;
  estimatedCostVnd: number;
  actualCostVnd: number;
  startedAt?: string | null;
  completedAt?: string | null;
  errorMessage?: string | null;
}

export interface ConfirmBulkImportPayload {
  selectedItemIds: string[];
  duplicateStrategy: 'UpdateByKnowledgeId' | 'SkipAndEnrichAssets' | 'Skip' | 'NewVersion' | 'Replace';
  dataClassification?: string;
  autoEnqueueIndexing?: boolean;
  batchName?: string;
}

export const bulkImportService = {
  async previewFiles(
    knowledgeBaseId: string,
    files: File[],
    options?: { batchName?: string; dataClassification?: string },
  ): Promise<ImportBatchDetail> {
    const form = new FormData();
    form.append('knowledgeBaseId', knowledgeBaseId);
    if (options?.batchName) form.append('batchName', options.batchName);
    if (options?.dataClassification) form.append('dataClassification', options.dataClassification);
    files.forEach((f) => form.append('files', f, f.name));

    const { data } = await httpClient.post<ImportBatchDetail>(
      '/knowledge-imports/preview-files',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 },
    );
    return data;
  },

  async previewZip(
    knowledgeBaseId: string,
    zipFile: File,
    options?: { batchName?: string; dataClassification?: string },
  ): Promise<ImportBatchDetail> {
    const form = new FormData();
    form.append('knowledgeBaseId', knowledgeBaseId);
    if (options?.batchName) form.append('batchName', options.batchName);
    if (options?.dataClassification) form.append('dataClassification', options.dataClassification);
    form.append('file', zipFile, zipFile.name);

    const { data } = await httpClient.post<ImportBatchDetail>(
      '/knowledge-imports/preview-zip',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180_000 },
    );
    return data;
  },

  async confirmBatch(
    batchId: string,
    payload: ConfirmBulkImportPayload,
  ): Promise<ImportBatchDetail> {
    const { data } = await httpClient.post<ImportBatchDetail>(
      `/knowledge-imports/batches/${batchId}/confirm`,
      payload,
    );
    return data;
  },

  async getBatches(
    params: ListQueryParams & { knowledgeBaseId?: string } = {},
  ): Promise<PaginatedResult<ImportBatchSummary>> {
    const query: Record<string, unknown> = toBackendQueryParams(params);
    if (params.knowledgeBaseId && params.knowledgeBaseId !== 'all') {
      query.knowledgeBaseId = params.knowledgeBaseId;
    }
    const { data } = await httpClient.get<BackendPagedResponse<ImportBatchSummary>>(
      '/knowledge-imports/batches',
      { params: query },
    );
    return mapBackendPagedResult(data);
  },

  async getBatchDetail(batchId: string): Promise<ImportBatchDetail> {
    const { data } = await httpClient.get<ImportBatchDetail>(
      `/knowledge-imports/batches/${batchId}`,
    );
    return data;
  },

  async getBatchProgress(batchId: string): Promise<ImportBatchProgress> {
    const { data } = await httpClient.get<ImportBatchProgress>(
      `/knowledge-imports/batches/${batchId}/progress`,
    );
    return data;
  },

  async retryFailed(batchId: string): Promise<ImportBatchDetail> {
    const { data } = await httpClient.post<ImportBatchDetail>(
      `/knowledge-imports/batches/${batchId}/retry-failed`,
    );
    return data;
  },

  async cancelPending(batchId: string): Promise<ImportBatchDetail> {
    const { data } = await httpClient.post<ImportBatchDetail>(
      `/knowledge-imports/batches/${batchId}/cancel`,
    );
    return data;
  },

  async debugRagRetrieval(payload: {
    query: string;
    knowledgeBaseIds?: string[];
    topK?: number;
  }): Promise<RagDebugResult> {
    const { data } = await httpClient.post<RagDebugResult>(
      '/knowledge/rag/debug',
      {
        query: payload.query,
        knowledgeBaseIds: payload.knowledgeBaseIds,
      },
      { params: { topK: payload.topK ?? 8 } },
    );
    return data;
  },
};

export interface RagDebugCandidate {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  knowledgeBaseName: string;
  applicationCode?: string | null;
  moduleName?: string | null;
  featureName?: string | null;
  intentCode?: string | null;
  headingPath?: string | null;
  vectorScore: number;
  keywordScore: number;
  metadataBoost: number;
  rerankPenalty: number;
  finalScore: number;
  selectedForContext: boolean;
  selectionReason?: string | null;
  linkedImageAssetId?: string | null;
  imageCaption?: string | null;
  snippet: string;
}

export interface RagDebugResult {
  originalQuery: string;
  normalizedQuery: string;
  appliedAliases: string[];
  distinctiveTerms: string[];
  inferredApplication?: string | null;
  inferredModule?: string | null;
  inferredIntent?: string | null;
  questionIntentCategory: string;
  shouldSearchRag: boolean;
  shouldInvokeBusinessApi: boolean;
  intentReason: string;
  retrievalStatus: string;
  statusMessage?: string | null;
  totalAuthorizedChunksScanned: number;
  topCandidates: RagDebugCandidate[];
  latencyMs: number;
}
