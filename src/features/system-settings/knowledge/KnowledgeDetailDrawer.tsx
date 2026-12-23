import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  GitCompare,
  History,
  Info,
  Pencil,
  RotateCcw,
  Send,
} from 'lucide-react';
import { Badge, Button, Drawer, Select, Skeleton, Tabs } from '@/components/ui';
import { ConfirmDialog, ErrorState } from '@/components/common';
import {
  aiKnowledgeService,
  getKnowledgeErrorMessage,
  KNOWLEDGE_SCOPE_TYPE_LABELS,
  type BusinessKnowledgeContentSnapshotDto,
} from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';
import {
  KnowledgePriorityBadge,
  KnowledgeStatusBadge,
  KnowledgeTypeBadge,
  SourceEvidenceList,
  VerificationBadge,
} from './knowledgeUiHelpers';

export interface KnowledgeDetailDrawerProps {
  open: boolean;
  knowledgePublicId: string | null;
  onClose: () => void;
  onEdit: (publicId: string) => void;
}

type DetailTab = 'content' | 'versions' | 'compare';

export const KnowledgeDetailDrawer: React.FC<KnowledgeDetailDrawerProps> = ({
  open,
  knowledgePublicId,
  onClose,
  onEdit,
}) => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<DetailTab>('content');
  const [viewMode, setViewMode] = useState<'draft' | 'published'>('draft');
  const [fromVer, setFromVer] = useState('');
  const [toVer, setToVer] = useState('');
  const [rollbackTarget, setRollbackTarget] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab('content');
      setViewMode('draft');
    }
  }, [open, knowledgePublicId]);

  const detailQuery = useQuery({
    queryKey: ['ai-knowledge-detail', knowledgePublicId ?? ''],
    queryFn: ({ signal }) => aiKnowledgeService.getKnowledgeDetail(knowledgePublicId!, signal),
    enabled: open && Boolean(knowledgePublicId),
  });

  const versionsQuery = useQuery({
    queryKey: ['ai-knowledge-versions', knowledgePublicId ?? ''],
    queryFn: ({ signal }) => aiKnowledgeService.getKnowledgeVersions(knowledgePublicId!, signal),
    enabled: open && Boolean(knowledgePublicId) && activeTab !== 'content',
  });

  const versions = useMemo(() => versionsQuery.data ?? [], [versionsQuery.data]);

  useEffect(() => {
    if (versions.length >= 2 && !fromVer && !toVer) {
      setToVer(String(versions[0].versionNumber));
      setFromVer(String(versions[1].versionNumber));
    }
  }, [versions, fromVer, toVer]);

  const compareQuery = useQuery({
    queryKey: ['ai-knowledge-compare', knowledgePublicId ?? '', fromVer, toVer],
    queryFn: ({ signal }) =>
      aiKnowledgeService.compareKnowledgeVersions(
        knowledgePublicId!,
        Number(fromVer),
        Number(toVer),
        signal,
      ),
    enabled:
      open &&
      Boolean(knowledgePublicId) &&
      activeTab === 'compare' &&
      Boolean(fromVer) &&
      Boolean(toVer) &&
      fromVer !== toVer,
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ai-knowledge-list'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-knowledge-detail'] });
    void queryClient.invalidateQueries({ queryKey: ['ai-knowledge-versions'] });
    void queryClient.invalidateQueries({ queryKey: ['knowledge-hub-overview'] });
  };

  const publishMutation = useMutation({
    mutationFn: () => aiKnowledgeService.publishKnowledge(knowledgePublicId!),
    onSuccess: () => {
      toast.success('Đã xuất bản kiến thức. AI sẽ sử dụng phiên bản mới này.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể xuất bản kiến thức.')),
  });

  const archiveMutation = useMutation({
    mutationFn: () => aiKnowledgeService.archiveKnowledge(knowledgePublicId!),
    onSuccess: () => {
      toast.success('Đã lưu trữ kiến thức.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể lưu trữ kiến thức.')),
  });

  const restoreMutation = useMutation({
    mutationFn: () => aiKnowledgeService.restoreKnowledge(knowledgePublicId!),
    onSuccess: () => {
      toast.success('Đã khôi phục kiến thức.');
      invalidateAll();
    },
    onError: (err) => toast.error(getKnowledgeErrorMessage(err, 'Không thể khôi phục kiến thức.')),
  });

  const rollbackMutation = useMutation({
    mutationFn: (versionNumber: number) =>
      aiKnowledgeService.rollbackKnowledgeVersion(
        knowledgePublicId!,
        versionNumber,
        `Khôi phục từ phiên bản v${versionNumber} về bản nháp`,
      ),
    onSuccess: (_res, ver) => {
      toast.success(`Đã khôi phục phiên bản v${ver} thành bản nháp hiện tại.`);
      setRollbackTarget(null);
      setActiveTab('content');
      setViewMode('draft');
      invalidateAll();
    },
    onError: (err) =>
      toast.error(getKnowledgeErrorMessage(err, 'Không thể khôi phục phiên bản cũ.')),
  });

  const detail = detailQuery.data;
  const activeSnapshot: BusinessKnowledgeContentSnapshotDto | null = detail
    ? viewMode === 'published' && detail.publishedContent
      ? detail.publishedContent
      : detail.draftContent
    : null;

  const versionOptions = versions.map((v) => ({
    value: String(v.versionNumber),
    label: `v${v.versionNumber} (${v.lifecycleState || '—'})`,
  }));

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        title={detail?.draftContent.title || detail?.knowledgeCode || 'Chi tiết kiến thức nghiệp vụ'}
        description={
          detail
            ? `Mã: ${detail.knowledgeCode} • Bản nháp v${detail.currentDraftVersionNumber}${
                detail.publishedVersionNumber != null
                  ? ` • Đang xuất bản v${detail.publishedVersionNumber}`
                  : ' • Chưa xuất bản'
              }`
            : undefined
        }
        widthClassName="max-w-4xl"
        footer={
          detail && (
            <>
              <Button variant="outline" onClick={onClose}>
                Đóng
              </Button>
              {detail.isDeleted ? (
                <Button
                  variant="primary"
                  isLoading={restoreMutation.isPending}
                  onClick={() => restoreMutation.mutate()}
                  leftIcon={<RotateCcw className="h-4 w-4" />}
                >
                  Khôi phục
                </Button>
              ) : (
                <>
                  {detail.status !== 'Archived' && (
                    <Button
                      variant="outline"
                      isLoading={archiveMutation.isPending}
                      onClick={() => archiveMutation.mutate()}
                      leftIcon={<Archive className="h-4 w-4" />}
                    >
                      Lưu trữ
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => onEdit(detail.publicId)}
                    leftIcon={<Pencil className="h-4 w-4" />}
                  >
                    Sửa bản nháp
                  </Button>
                  <Button
                    variant="primary"
                    isLoading={publishMutation.isPending}
                    onClick={() => publishMutation.mutate()}
                    leftIcon={<Send className="h-4 w-4" />}
                  >
                    Xuất bản
                  </Button>
                </>
              )}
            </>
          )
        }
      >
        {detailQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        ) : detailQuery.isError ? (
          <ErrorState
            title="Không thể tải chi tiết kiến thức"
            message={getKnowledgeErrorMessage(detailQuery.error)}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detail ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <KnowledgeStatusBadge value={detail.status} isDeleted={detail.isDeleted} />
              <KnowledgeTypeBadge value={detail.draftContent.knowledgeType} />
              <KnowledgePriorityBadge value={detail.draftContent.priority} />
              <VerificationBadge value={detail.draftContent.verificationLevel} />
              {detail.hasUnpublishedDraftChanges && (
                <Badge variant="warning">Bản nháp có thay đổi chưa xuất bản</Badge>
              )}
              {detail.isManuallyEdited && <Badge variant="outline">Đã chỉnh sửa thủ công</Badge>}
            </div>

            {detail.hasUnpublishedDraftChanges && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Bản nháp hiện tại (v{detail.currentDraftVersionNumber}) khác với bản đang xuất bản{' '}
                  {detail.publishedVersionNumber != null
                    ? `(v${detail.publishedVersionNumber})`
                    : '(chưa có bản xuất bản)'}
                  . AI chỉ sử dụng nội dung đã xuất bản.
                </span>
              </div>
            )}

            <Tabs
              activeKey={activeTab}
              onChange={(k) => setActiveTab(k as DetailTab)}
              items={[
                { key: 'content', label: 'Nội dung chi tiết' },
                { key: 'versions', label: 'Lịch sử phiên bản', icon: <History className="h-4 w-4" /> },
                {
                  key: 'compare',
                  label: 'So sánh phiên bản',
                  icon: <GitCompare className="h-4 w-4" />,
                },
              ]}
            />

            {activeTab === 'content' && activeSnapshot && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={viewMode === 'draft' ? 'primary' : 'outline'}
                    onClick={() => setViewMode('draft')}
                  >
                    Xem Bản nháp (v{detail.currentDraftVersionNumber})
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={viewMode === 'published' ? 'primary' : 'outline'}
                    disabled={!detail.publishedContent}
                    onClick={() => setViewMode('published')}
                  >
                    Xem Bản đang xuất bản
                    {detail.publishedVersionNumber != null
                      ? ` (v${detail.publishedVersionNumber})`
                      : ' (Chưa có)'}
                  </Button>
                </div>

                <div className="space-y-3 rounded-xl border border-border p-4 text-xs">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <span className="text-content-secondary">Phân hệ: </span>
                      <span className="font-medium text-content-primary">
                        {activeSnapshot.module || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-content-secondary">Thuật ngữ: </span>
                      <span className="font-medium text-content-primary">
                        {activeSnapshot.term || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-content-secondary">Hiệu lực: </span>
                      <span className="font-medium text-content-primary">
                        {activeSnapshot.effectiveFrom || '—'} → {activeSnapshot.effectiveTo || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-content-secondary">Cập nhật: </span>
                      <span className="font-medium text-content-primary">
                        {formatDateTime(detail.updatedAt)}
                        {detail.updatedByEmployeeCode ? ` (${detail.updatedByEmployeeCode})` : ''}
                      </span>
                    </div>
                  </div>

                  {activeSnapshot.description && (
                    <div>
                      <div className="mb-1 font-semibold text-content-secondary">Mô tả:</div>
                      <p className="text-sm text-content-primary whitespace-pre-wrap break-words">
                        {activeSnapshot.description}
                      </p>
                    </div>
                  )}

                  {activeSnapshot.businessRule && (
                    <div>
                      <div className="mb-1 font-semibold text-content-secondary">
                        Quy tắc nghiệp vụ:
                      </div>
                      <p className="rounded-lg bg-background/60 p-3 text-sm text-content-primary whitespace-pre-wrap break-words">
                        {activeSnapshot.businessRule}
                      </p>
                    </div>
                  )}

                  {activeSnapshot.formula && (
                    <div>
                      <div className="mb-1 font-semibold text-content-secondary">Công thức:</div>
                      <pre className="overflow-x-auto rounded-lg border border-border bg-background/70 p-3 font-mono text-xs text-content-primary whitespace-pre-wrap">
                        {activeSnapshot.formula}
                      </pre>
                    </div>
                  )}

                  {(activeSnapshot.applicableConditions?.length ?? 0) > 0 && (
                    <div>
                      <div className="mb-1 font-semibold text-content-secondary">
                        Điều kiện áp dụng:
                      </div>
                      <ul className="list-disc space-y-1 pl-4 text-content-primary">
                        {activeSnapshot.applicableConditions!.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {(activeSnapshot.exceptions?.length ?? 0) > 0 && (
                    <div>
                      <div className="mb-1 font-semibold text-content-secondary">Ngoại lệ:</div>
                      <ul className="list-disc space-y-1 pl-4 text-content-primary">
                        {activeSnapshot.exceptions!.map((ex, i) => (
                          <li key={i}>{ex}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <div className="mb-1 font-semibold text-content-secondary">Phạm vi áp dụng:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(detail.scopes ?? []).map((sc, i) => (
                        <Badge key={i} variant="outline">
                          {KNOWLEDGE_SCOPE_TYPE_LABELS[sc.scopeType || ''] ?? sc.scopeType}
                          {sc.targetName ? `: ${sc.targetName}` : ''}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 font-semibold text-content-secondary">
                      Bằng chứng mã nguồn:
                    </div>
                    <SourceEvidenceList items={activeSnapshot.sourceEvidence} />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'versions' && (
              <div className="space-y-3">
                {versionsQuery.isLoading ? (
                  <Skeleton className="h-32 w-full rounded-xl" />
                ) : versions.length === 0 ? (
                  <p className="text-xs text-content-secondary">Chưa có lịch sử phiên bản.</p>
                ) : (
                  versions.map((ver) => (
                    <div
                      key={ver.versionNumber}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="primary" className="font-mono">
                            v{ver.versionNumber}
                          </Badge>
                          <Badge variant="outline">{ver.lifecycleState || '—'}</Badge>
                          {ver.sourceType && <Badge variant="default">{ver.sourceType}</Badge>}
                        </div>
                        <div className="text-content-primary">
                          {ver.changeSummary || 'Không có ghi chú thay đổi'}
                        </div>
                        <div className="text-content-secondary">
                          Tạo lúc: {formatDateTime(ver.createdAt)}
                          {ver.createdByEmployeeCode ? ` bởi ${ver.createdByEmployeeCode}` : ''}
                        </div>
                      </div>
                      {!detail.isDeleted && ver.versionNumber !== detail.currentDraftVersionNumber && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setRollbackTarget(ver.versionNumber)}
                          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                        >
                          Khôi phục về nháp
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'compare' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Select
                    label="Phiên bản gốc (Từ)"
                    options={versionOptions}
                    value={fromVer}
                    onChange={setFromVer}
                  />
                  <Select
                    label="Phiên bản so sánh (Đến)"
                    options={versionOptions}
                    value={toVer}
                    onChange={setToVer}
                  />
                </div>

                {fromVer && toVer && fromVer === toVer ? (
                  <p className="text-xs text-content-secondary">
                    Vui lòng chọn hai phiên bản khác nhau để so sánh.
                  </p>
                ) : compareQuery.isLoading ? (
                  <Skeleton className="h-32 w-full rounded-xl" />
                ) : compareQuery.isError ? (
                  <ErrorState
                    title="Không thể so sánh phiên bản"
                    message={getKnowledgeErrorMessage(compareQuery.error)}
                    onRetry={() => void compareQuery.refetch()}
                  />
                ) : compareQuery.data ? (
                  (compareQuery.data.changes?.length ?? 0) === 0 ? (
                    <p className="text-xs text-content-secondary">
                      Không có khác biệt giữa hai phiên bản đã chọn.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {compareQuery.data.changes!.map((diff, i) => (
                        <div key={i} className="rounded-xl border border-border p-3 text-xs space-y-2">
                          <div className="font-mono font-semibold text-primary">
                            {diff.fieldName}
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-2">
                              <div className="mb-1 text-[11px] font-semibold text-danger">
                                Trước (v{compareQuery.data.fromVersionNumber})
                              </div>
                              <div className="whitespace-pre-wrap break-words text-content-primary">
                                {diff.beforeValue || '—'}
                              </div>
                            </div>
                            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2">
                              <div className="mb-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                Sau (v{compareQuery.data.toVersionNumber})
                              </div>
                              <div className="whitespace-pre-wrap break-words text-content-primary">
                                {diff.afterValue || '—'}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : null}
              </div>
            )}
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={rollbackTarget !== null}
        title="Khôi phục phiên bản cũ thành bản nháp?"
        description={`Nội dung của phiên bản v${rollbackTarget} sẽ được sao chép vào Bản nháp hiện tại. Phiên bản đang xuất bản vẫn được giữ nguyên cho đến khi bạn xuất bản lại.`}
        confirmLabel="Khôi phục về nháp"
        isLoading={rollbackMutation.isPending}
        onClose={() => setRollbackTarget(null)}
        onConfirm={() => {
          if (rollbackTarget !== null) rollbackMutation.mutate(rollbackTarget);
        }}
      />
    </>
  );
};
