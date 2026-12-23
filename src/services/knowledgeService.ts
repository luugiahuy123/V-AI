import { APP_CONFIG } from '@/lib/config';
import { httpClient } from '@/lib/axios';
import {
  mockDb,
  paginateArray,
  recordMockAudit,
  simulateApiCall,
} from '@/mocks/mockDb';
import type {
  ApiActionResponse,
  AuthorizedKnowledgeBaseItem,
  DocumentVersionItem,
  IndexingEstimateResult,
  IndexingJobItem,
  KnowledgeBase,
  KnowledgeDataSource,
  KnowledgeDocument,
  ListQueryParams,
  PaginatedResult,
} from '@/types';
import {
  type BackendPagedResponse,
  mapBackendPagedResult,
  toBackendQueryParams,
} from './apiMappers';

export const knowledgeService = {
  async getKnowledgeBases(
    params: ListQueryParams = {},
  ): Promise<PaginatedResult<KnowledgeBase>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<KnowledgeBase>>(
        '/knowledge-bases',
        { params: toBackendQueryParams(params) },
      );
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.knowledgeBases];
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (kb) =>
            kb.name.toLowerCase().includes(q) ||
            kb.code.toLowerCase().includes(q) ||
            kb.department.toLowerCase().includes(q),
        );
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((kb) => kb.status === params.status);
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 12));
    });
  },

  async saveKnowledgeBase(
    payload: Partial<KnowledgeBase> & { id?: string },
  ): Promise<KnowledgeBase> {
    if (!APP_CONFIG.useMockApi) {
      if (payload.id) {
        const { data } = await httpClient.put<KnowledgeBase>(
          `/knowledge-bases/${payload.id}`,
          payload,
        );
        return data;
      }
      const { data } = await httpClient.post<KnowledgeBase>('/knowledge-bases', payload);
      return data;
    }
    return simulateApiCall(() => {
      const now = new Date().toISOString();
      if (payload.id) {
        const idx = mockDb.knowledgeBases.findIndex((k) => k.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy Kho tri thức.');
        mockDb.knowledgeBases[idx] = {
          ...mockDb.knowledgeBases[idx],
          ...payload,
          id: payload.id,
          updatedAt: now,
        };
        return structuredClone(mockDb.knowledgeBases[idx]);
      }

      const created: KnowledgeBase = {
        id: `kb-${Date.now()}`,
        name: payload.name || 'Kho tri thức mới',
        code: payload.code || `KB_${Date.now()}`,
        description: payload.description || '',
        department: payload.department || 'Toàn công ty',
        owner: payload.owner || 'Nguyễn Minh Quản Trị',
        accessScope: payload.accessScope || 'company',
        documentCount: 0,
        chunkCount: 0,
        status: payload.status || 'active',
        lastIndexedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      mockDb.knowledgeBases.unshift(created);
      recordMockAudit('CREATE_KB', 'Kho tri thức', created.name, `Khởi tạo kho tri thức ${created.code}`);
      return structuredClone(created);
    });
  },

  async triggerReindexKnowledgeBase(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      throw new Error(
        'Lập chỉ mục Vector (Qdrant RAG Indexing) thuộc phạm vi Phase 06 và chưa kích hoạt ở Phase 03.',
      );
    }
    return simulateApiCall(() => {
      const kb = mockDb.knowledgeBases.find((k) => k.id === id);
      if (!kb) throw new Error('Không tìm thấy Kho tri thức.');
      kb.status = 'active';
      kb.lastIndexedAt = new Date().toISOString();
      kb.updatedAt = kb.lastIndexedAt;
      recordMockAudit('REINDEX_KB', 'Kho tri thức', kb.name, 'Lập chỉ mục mô phỏng thành công.');
      return {
        success: true,
        message: `Đã hoàn tất lập chỉ mục giả lập cho "${kb.name}".`,
      };
    }, { delayMs: 550 });
  },

  async deleteKnowledgeBase(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/knowledge-bases/${id}`);
      return { success: true, message: 'Đã xóa Kho tri thức và các tài liệu liên quan.' };
    }
    return simulateApiCall(() => {
      mockDb.knowledgeBases = mockDb.knowledgeBases.filter((k) => k.id !== id);
      mockDb.documents = mockDb.documents.filter((d) => d.knowledgeBaseId !== id);
      return { success: true, message: 'Đã xóa Kho tri thức và các tài liệu liên quan.' };
    });
  },

  // ===== DOCUMENTS =====
  async getDocuments(
    params: ListQueryParams & { knowledgeBaseId?: string } = {},
  ): Promise<PaginatedResult<KnowledgeDocument>> {
    if (!APP_CONFIG.useMockApi) {
      const endpoint =
        params.knowledgeBaseId && params.knowledgeBaseId !== 'all'
          ? `/knowledge-bases/${params.knowledgeBaseId}/documents`
          : '/documents';
      const { data } = await httpClient.get<BackendPagedResponse<KnowledgeDocument>>(
        endpoint,
        { params: toBackendQueryParams(params) },
      );
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.documents];
      if (params.knowledgeBaseId && params.knowledgeBaseId !== 'all') {
        filtered = filtered.filter((d) => d.knowledgeBaseId === params.knowledgeBaseId);
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((d) => d.status === params.status);
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            d.fileName.toLowerCase().includes(q) ||
            d.knowledgeBaseName.toLowerCase().includes(q),
        );
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 8));
    });
  },

  async uploadMockDocument(payload: {
    knowledgeBaseId: string;
    title: string;
    fileName: string;
    fileType: 'PDF' | 'DOCX' | 'XLSX' | 'TXT';
    fileSize: number;
  }): Promise<KnowledgeDocument> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.post<KnowledgeDocument>('/documents', payload);
      return data;
    }
    return simulateApiCall(() => {
      const kb = mockDb.knowledgeBases.find((k) => k.id === payload.knowledgeBaseId);
      const now = new Date().toISOString();
      const doc: KnowledgeDocument = {
        id: `doc-${Date.now()}`,
        knowledgeBaseId: payload.knowledgeBaseId,
        knowledgeBaseName: kb?.name || 'Kho tri thức chung',
        title: payload.title,
        fileName: payload.fileName,
        fileType: payload.fileType,
        fileSize: payload.fileSize,
        chunkCount: 0,
        uploadedBy: 'Nguyễn Minh Quản Trị',
        status: 'Pending',
        uploadedAt: now,
      };
      mockDb.documents.unshift(doc);
      if (kb) {
        kb.documentCount += 1;
        kb.updatedAt = now;
      }
      return structuredClone(doc);
    });
  },

  async reindexDocument(id: string): Promise<KnowledgeDocument> {
    if (!APP_CONFIG.useMockApi) {
      throw new Error(
        'Lập chỉ mục tài liệu Vector thuộc phạm vi Phase 06 và chưa kích hoạt ở Phase 03.',
      );
    }
    return simulateApiCall(() => {
      const doc = mockDb.documents.find((d) => d.id === id);
      if (!doc) throw new Error('Không tìm thấy tài liệu.');
      doc.status = 'Indexed';
      doc.chunkCount = Math.max(24, Math.round(doc.fileSize / 18_000));
      doc.indexedAt = new Date().toISOString();
      const kb = mockDb.knowledgeBases.find((k) => k.id === doc.knowledgeBaseId);
      if (kb) {
        kb.chunkCount += doc.chunkCount;
        kb.lastIndexedAt = doc.indexedAt;
      }
      return structuredClone(doc);
    }, { delayMs: 450 });
  },

  async deleteDocument(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/documents/${id}`);
      return { success: true, message: 'Đã xóa tài liệu khỏi kho tri thức.' };
    }
    return simulateApiCall(() => {
      const doc = mockDb.documents.find((d) => d.id === id);
      if (doc) {
        const kb = mockDb.knowledgeBases.find((k) => k.id === doc.knowledgeBaseId);
        if (kb && kb.documentCount > 0) kb.documentCount -= 1;
      }
      mockDb.documents = mockDb.documents.filter((d) => d.id !== id);
      return { success: true, message: 'Đã xóa tài liệu khỏi kho tri thức.' };
    });
  },

  // ===== DATA SOURCES =====
  async getDataSources(
    params: ListQueryParams = {},
  ): Promise<PaginatedResult<KnowledgeDataSource>> {
    if (!APP_CONFIG.useMockApi) {
      const { data } = await httpClient.get<BackendPagedResponse<KnowledgeDataSource>>(
        '/data-sources',
        { params: toBackendQueryParams(params) },
      );
      return mapBackendPagedResult(data);
    }
    return simulateApiCall(() => {
      let filtered = [...mockDb.dataSources];
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(
          (ds) =>
            ds.name.toLowerCase().includes(q) ||
            ds.code.toLowerCase().includes(q) ||
            ds.knowledgeBaseName.toLowerCase().includes(q),
        );
      }
      if (params.status && params.status !== 'all') {
        filtered = filtered.filter((ds) => ds.status === params.status);
      }
      return structuredClone(paginateArray(filtered, params.page ?? 1, params.pageSize ?? 10));
    });
  },

  async saveDataSource(
    payload: Partial<KnowledgeDataSource> & { id?: string },
  ): Promise<KnowledgeDataSource> {
    if (!APP_CONFIG.useMockApi) {
      if (payload.id) {
        const { data } = await httpClient.put<KnowledgeDataSource>(
          `/data-sources/${payload.id}`,
          payload,
        );
        return data;
      }
      const { data } = await httpClient.post<KnowledgeDataSource>('/data-sources', payload);
      return data;
    }
    return simulateApiCall(() => {
      const kb = mockDb.knowledgeBases.find((k) => k.id === payload.knowledgeBaseId);
      const now = new Date().toISOString();
      if (payload.id) {
        const idx = mockDb.dataSources.findIndex((d) => d.id === payload.id);
        if (idx === -1) throw new Error('Không tìm thấy nguồn dữ liệu.');
        mockDb.dataSources[idx] = {
          ...mockDb.dataSources[idx],
          ...payload,
          knowledgeBaseName: kb?.name || mockDb.dataSources[idx].knowledgeBaseName,
        };
        return structuredClone(mockDb.dataSources[idx]);
      }

      const created: KnowledgeDataSource = {
        id: `ds-${Date.now()}`,
        name: payload.name || 'Nguồn dữ liệu mới',
        code: payload.code || `DS_${Date.now()}`,
        sourceType: payload.sourceType || 'InternalPortal',
        knowledgeBaseId: payload.knowledgeBaseId || 'kb-sop',
        knowledgeBaseName: kb?.name || 'Quy trình nội bộ',
        syncFrequency: payload.syncFrequency || 'Hằng đêm (23:00)',
        documentCount: 0,
        status: payload.status || 'connected',
        lastSyncedAt: now,
      };
      mockDb.dataSources.unshift(created);
      return structuredClone(created);
    });
  },

  async syncDataSource(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      throw new Error(
        'Đồng bộ tự động nguồn dữ liệu thuộc phạm vi Phase 06 và chưa kích hoạt ở Phase 03.',
      );
    }
    return simulateApiCall(() => {
      const ds = mockDb.dataSources.find((d) => d.id === id);
      if (!ds) throw new Error('Không tìm thấy nguồn dữ liệu.');
      ds.status = 'connected';
      ds.lastSyncedAt = new Date().toISOString();
      return {
        success: true,
        message: `Đã đồng bộ giả lập nguồn "${ds.name}" thành công.`,
      };
    }, { delayMs: 500 });
  },

  async deleteDataSource(id: string): Promise<ApiActionResponse> {
    if (!APP_CONFIG.useMockApi) {
      await httpClient.delete(`/data-sources/${id}`);
      return { success: true, message: 'Đã xóa nguồn dữ liệu.' };
    }
    return simulateApiCall(() => {
      mockDb.dataSources = mockDb.dataSources.filter((d) => d.id !== id);
      return { success: true, message: 'Đã xóa nguồn dữ liệu.' };
    });
  },

  // ===== PHASE 06: REAL DOCUMENT UPLOAD, VERSIONING, CLOUD APPROVAL, INDEXING & RAG =====
  async getAuthorizedKnowledgeBases(agentId?: string): Promise<AuthorizedKnowledgeBaseItem[]> {
    if (APP_CONFIG.useMockApi) {
      return mockDb.knowledgeBases.map((kb) => ({
        id: kb.id,
        code: kb.code,
        name: kb.name,
        department: kb.department,
        classification: kb.dataClassification ?? 'INTERNAL',
        cloudProcessingAllowed: kb.cloudProcessingAllowed ?? true,
      }));
    }
    const { data } = await httpClient.get<AuthorizedKnowledgeBaseItem[]>('/knowledge-bases/authorized', {
      params: agentId ? { agentId } : undefined,
    });
    return data;
  },

  async updateKnowledgeBaseCloudPolicy(
    knowledgeBaseId: string,
    payload: { dataClassification: string; cloudProcessingAllowed: boolean },
  ): Promise<KnowledgeBase> {
    const { data } = await httpClient.post<KnowledgeBase>(
      `/knowledge-bases/${knowledgeBaseId}/cloud-policy`,
      payload,
    );
    return data;
  },

  async uploadRealDocument(
    knowledgeBaseId: string,
    file: File,
    options?: { title?: string; dataClassification?: string },
  ): Promise<KnowledgeDocument> {
    const form = new FormData();
    form.append('file', file);
    if (options?.title) form.append('title', options.title);
    if (options?.dataClassification) form.append('dataClassification', options.dataClassification);

    const { data } = await httpClient.post<KnowledgeDocument>(
      `/knowledge-bases/${knowledgeBaseId}/documents`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data;
  },

  async uploadDocumentVersion(
    documentId: string,
    file: File,
    changeDescription?: string,
  ): Promise<KnowledgeDocument> {
    const form = new FormData();
    form.append('file', file);
    if (changeDescription) form.append('changeDescription', changeDescription);

    const { data } = await httpClient.post<KnowledgeDocument>(
      `/documents/${documentId}/versions`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    return data;
  },

  async getDocumentVersions(documentId: string): Promise<DocumentVersionItem[]> {
    const { data } = await httpClient.get<DocumentVersionItem[]>(`/documents/${documentId}/versions`);
    return data;
  },

  async downloadDocument(documentId: string, fallbackFileName: string): Promise<void> {
    const response = await httpClient.get<Blob>(`/documents/${documentId}/download`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = fallbackFileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async approveDocumentCloud(
    documentId: string,
    approved: boolean,
    dataClassification?: string,
  ): Promise<KnowledgeDocument> {
    const { data } = await httpClient.post<KnowledgeDocument>(`/documents/${documentId}/approve-cloud`, {
      approved,
      dataClassification,
    });
    return data;
  },

  async estimateDocumentIndexing(documentId: string): Promise<IndexingEstimateResult> {
    const { data } = await httpClient.post<IndexingEstimateResult>(`/documents/${documentId}/estimate-indexing`);
    return data;
  },

  async startDocumentIndexing(documentId: string, isReindex = false): Promise<IndexingJobItem> {
    const endpoint = isReindex ? `/documents/${documentId}/reindex` : `/documents/${documentId}/index`;
    const { data } = await httpClient.post<IndexingJobItem>(endpoint);
    return data;
  },

  async archiveDocument(documentId: string): Promise<void> {
    await httpClient.post(`/documents/${documentId}/archive`);
  },

  async getIndexingJobs(
    params: ListQueryParams & { knowledgeBaseId?: string } = {},
  ): Promise<PaginatedResult<IndexingJobItem>> {
    const { data } = await httpClient.get<BackendPagedResponse<IndexingJobItem>>('/indexing-jobs', {
      params: {
        ...toBackendQueryParams(params),
        ...(params.knowledgeBaseId ? { knowledgeBaseId: params.knowledgeBaseId } : {}),
      },
    });
    return mapBackendPagedResult(data);
  },

  async cancelIndexingJob(jobId: string): Promise<IndexingJobItem> {
    const { data } = await httpClient.post<IndexingJobItem>(`/indexing-jobs/${jobId}/cancel`);
    return data;
  },

  async retryIndexingJob(jobId: string): Promise<IndexingJobItem> {
    const { data } = await httpClient.post<IndexingJobItem>(`/indexing-jobs/${jobId}/retry`);
    return data;
  },
};
