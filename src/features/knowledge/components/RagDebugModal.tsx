import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Bug, Image as ImageIcon, Search, Sparkles } from 'lucide-react';
import { Badge, Button, Input, Modal, Select } from '@/components/ui';
import { bulkImportService, type RagDebugResult } from '@/services/bulkImportService';
import { toast } from '@/stores/toastStore';
import type { KnowledgeBase } from '@/types';

interface RagDebugModalProps {
  open: boolean;
  onClose: () => void;
  knowledgeBases: KnowledgeBase[];
}

export const RagDebugModal: React.FC<RagDebugModalProps> = ({
  open,
  onClose,
  knowledgeBases,
}) => {
  const [query, setQuery] = useState('Hướng dẫn tôi đăng ký nghỉ phép');
  const [kbId, setKbId] = useState('all');
  const [result, setResult] = useState<RagDebugResult | null>(null);

  const debugMutation = useMutation({
    mutationFn: () =>
      bulkImportService.debugRagRetrieval({
        query: query.trim(),
        knowledgeBaseIds: kbId !== 'all' ? [kbId] : undefined,
        topK: 8,
      }),
    onSuccess: (res) => setResult(res),
    onError: (err: unknown) => {
      toast.error(
        'Kiểm tra RAG Debug thất bại',
        err instanceof Error ? err.message : undefined,
      );
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Kiểm tra truy xuất RAG (Admin RAG Debug & Observability)"
      size="xl"
      footer={<Button onClick={onClose}>Đóng</Button>}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <Input
              label="Câu hỏi kiểm thử"
              placeholder="vd: Hướng dẫn tôi nghĩ phép / cách xin OT..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Select
            label="Phạm vi Kho tri thức"
            value={kbId}
            onChange={setKbId}
            options={[
              { value: 'all', label: 'Tất cả kho được cấp quyền' },
              ...knowledgeBases.map((kb) => ({ value: kb.id, label: kb.name })),
            ]}
          />
          <div className="flex items-end">
            <Button
              className="w-full"
              leftIcon={<Search className="h-4 w-4" />}
              onClick={() => debugMutation.mutate()}
              isLoading={debugMutation.isPending}
              disabled={!query.trim()}
            >
              Chạy Debug RAG
            </Button>
          </div>
        </div>

        {result && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-border bg-background/60 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-content-primary">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>Phân tích Truy vấn & Intent</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="primary">{result.questionIntentCategory}</Badge>
                  <Badge variant={result.shouldSearchRag ? 'success' : 'outline'}>
                    RAG: {result.shouldSearchRag ? 'Bật' : 'Tắt'}
                  </Badge>
                  <Badge variant={result.shouldInvokeBusinessApi ? 'warning' : 'outline'}>
                    Business API: {result.shouldInvokeBusinessApi ? 'Cần' : 'Không cần'}
                  </Badge>
                  <span className="text-content-secondary">{result.latencyMs} ms</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <div>
                  <span className="text-content-secondary">Truy vấn chuẩn hóa:</span>{' '}
                  <strong className="text-content-primary">{result.normalizedQuery}</strong>
                </div>
                <div>
                  <span className="text-content-secondary">Nghiệp vụ suy luận:</span>{' '}
                  <strong>
                    {[result.inferredApplication, result.inferredModule, result.inferredIntent]
                      .filter(Boolean)
                      .join(' / ') || 'Chung'}
                  </strong>
                </div>
              </div>

              {result.appliedAliases.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-content-secondary">Alias đã áp dụng:</span>
                  {result.appliedAliases.map((a, idx) => (
                    <Badge key={idx} variant="outline">
                      {a}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="text-content-secondary">
                <strong>Lý do phân loại:</strong> {result.intentReason} • Quét{' '}
                <strong>{result.totalAuthorizedChunksScanned}</strong> chunks được cấp quyền.
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                  <tr>
                    <th className="px-3 py-2">Tài liệu / Mục / Nghiệp vụ</th>
                    <th className="px-3 py-2">Vector / KW</th>
                    <th className="px-3 py-2">Meta / Rerank</th>
                    <th className="px-3 py-2">Ảnh</th>
                    <th className="px-3 py-2">Kết quả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {result.topCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-content-secondary">
                        <Bug className="mx-auto mb-1 h-5 w-5 opacity-60" />
                        {result.statusMessage || 'Không tìm thấy chunk ứng viên nào.'}
                      </td>
                    </tr>
                  ) : (
                    result.topCandidates.map((c) => (
                      <tr key={c.chunkId} className={c.selectedForContext ? 'bg-primary/5' : ''}>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-content-primary">{c.documentTitle}</div>
                          <div className="text-[11px] text-content-secondary">
                            {[c.moduleName, c.featureName, c.headingPath].filter(Boolean).join(' › ')}
                          </div>
                          <div className="mt-1 line-clamp-2 text-[11px] text-content-secondary">
                            {c.snippet}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">
                          <div>V: {c.vectorScore.toFixed(3)}</div>
                          <div>K: {c.keywordScore.toFixed(2)}</div>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px]">
                          <div className="text-emerald-600">+{c.metadataBoost.toFixed(3)}</div>
                          <div className={c.rerankPenalty > 0 ? 'text-danger' : 'text-content-secondary'}>
                            -{c.rerankPenalty.toFixed(3)}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          {c.linkedImageAssetId ? (
                            <Badge variant="success">
                              <ImageIcon className="mr-1 inline h-3 w-3" />
                              Có ảnh
                            </Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant={c.selectedForContext ? 'success' : 'outline'}>
                            {c.selectedForContext ? 'Chọn' : 'Loại'}
                          </Badge>
                          <div className="mt-0.5 text-[10px] text-content-secondary">
                            {c.selectionReason}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
