import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, Select } from '@/components/ui';
import { ErrorState } from '@/components/common';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import { aiEmbeddingSyncService, isValidGuid } from '@/services/aiEmbeddingSyncService';
import { getKnowledgeErrorMessage } from '@/services/aiKnowledgeService';
import { formatDateTime } from '@/utils/format';

export interface EmbeddingAuditTabProps {
  initialSystemPublicId?: string;
  onJumpToJobs: (keyword: string) => void;
}

export const EmbeddingAuditTab: React.FC<EmbeddingAuditTabProps> = ({
  initialSystemPublicId,
  onJumpToJobs,
}) => {
  const [selectedSystemId, setSelectedSystemId] = useState<string>(
    initialSystemPublicId && isValidGuid(initialSystemPublicId)
      ? initialSystemPublicId
      : 'all',
  );

  useEffect(() => {
    if (initialSystemPublicId && isValidGuid(initialSystemPublicId)) {
      setSelectedSystemId(initialSystemPublicId);
    }
  }, [initialSystemPublicId]);

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const systemOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống nghiệp vụ' },
      ...(systemsQuery.data ?? []).map((s) => ({
        value: s.publicId,
        label: `${s.name} (${s.code})`,
      })),
    ],
    [systemsQuery.data],
  );

  const auditQuery = useQuery({
    queryKey: ['ai-embedding-audit', selectedSystemId],
    queryFn: ({ signal }) =>
      aiEmbeddingSyncService.runConsistencyAudit(
        selectedSystemId !== 'all' ? selectedSystemId : undefined,
        signal,
      ),
    enabled: false,
  });

  const data = auditQuery.data;

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="space-y-2 flex-1 min-w-[260px]">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-content-primary">
              Đối soát tính nhất quán dữ liệu và Kho vector
            </h3>
            <p className="text-xs text-content-secondary">
              Chỉ kiểm tra và báo cáo sai lệch khi bạn nhấn nút. Không tự động lập chỉ mục lại hay
              xóa bản ghi vector.
            </p>
          </div>
          <div className="w-full sm:w-80">
            <Select
              label="Phạm vi đối soát theo hệ thống"
              options={systemOptions}
              value={selectedSystemId}
              onChange={setSelectedSystemId}
            />
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          isLoading={auditQuery.isFetching}
          onClick={() => void auditQuery.refetch()}
          leftIcon={<ShieldCheck className="h-4 w-4" />}
        >
          Kiểm tra tính nhất quán
        </Button>
      </Card>

      {!data && !auditQuery.isFetching && !auditQuery.isError && (
        <Card className="flex items-start gap-2.5 p-5 text-xs text-content-secondary">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            Chọn hệ thống (hoặc để tất cả) rồi nhấn <strong>Kiểm tra tính nhất quán</strong> để đối
            soát dữ liệu gốc với kho vector trên Qdrant.
          </span>
        </Card>
      )}

      {auditQuery.isError && (
        <Card className="p-6">
          <ErrorState
            title="Không thể thực hiện đối soát dữ liệu"
            message={getKnowledgeErrorMessage(auditQuery.error)}
            onRetry={() => void auditQuery.refetch()}
          />
        </Card>
      )}

      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
            <Card className="p-3.5">
              <div className="text-content-secondary">Đối tượng hợp lệ</div>
              <div className="mt-1 text-xl font-bold tabular-nums">{data.indexableSqlCount}</div>
            </Card>
            <Card className="p-3.5">
              <div className="text-content-secondary">Đang theo dõi đồng bộ</div>
              <div className="mt-1 text-xl font-bold tabular-nums">{data.trackedSyncCount}</div>
            </Card>
            <Card className="p-3.5">
              <div className="text-content-secondary">Bản ghi vector bị thiếu</div>
              <div className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {data.missingInQdrantCount}
              </div>
            </Card>
            <Card className="p-3.5">
              <div className="text-content-secondary">Bản ghi vector lỗi thời</div>
              <div className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {data.outdatedCount}
              </div>
            </Card>
            <Card className="p-3.5">
              <div className="text-content-secondary">Vector không còn gốc</div>
              <div className="mt-1 text-xl font-bold text-danger tabular-nums">
                {data.orphanInQdrantCount}
              </div>
            </Card>
          </div>

          <div className="text-xs text-content-secondary">
            Thời điểm đối soát: {formatDateTime(data.checkedAtUtc)}
          </div>

          {data.missingInQdrantCount === 0 &&
          data.outdatedCount === 0 &&
          data.orphanInQdrantCount === 0 ? (
            <Card className="flex items-center gap-2 p-4 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>Dữ liệu gốc và Kho vector đang đồng nhất 100%.</span>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card className="space-y-2.5 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-content-primary">Thiếu trong Kho vector</span>
                  <Badge variant="warning">{data.missingObjectCodes?.length ?? 0}</Badge>
                </div>
                {(data.missingObjectCodes?.length ?? 0) === 0 ? (
                  <p className="text-content-secondary">Không có đối tượng thiếu.</p>
                ) : (
                  <div className="space-y-1.5">
                    {data.missingObjectCodes!.map((code) => (
                      <div
                        key={code}
                        className="flex items-center justify-between rounded border border-border px-2.5 py-1.5"
                      >
                        <code className="font-mono">{code}</code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onJumpToJobs(code)}
                          rightIcon={<ArrowRight className="h-3 w-3" />}
                        >
                          Xử lý
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-2.5 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-content-primary">Bản ghi vector lỗi thời</span>
                  <Badge variant="warning">{data.outdatedObjectCodes?.length ?? 0}</Badge>
                </div>
                {(data.outdatedObjectCodes?.length ?? 0) === 0 ? (
                  <p className="text-content-secondary">Không có đối tượng lỗi thời.</p>
                ) : (
                  <div className="space-y-1.5">
                    {data.outdatedObjectCodes!.map((code) => (
                      <div
                        key={code}
                        className="flex items-center justify-between rounded border border-border px-2.5 py-1.5"
                      >
                        <code className="font-mono">{code}</code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onJumpToJobs(code)}
                          rightIcon={<ArrowRight className="h-3 w-3" />}
                        >
                          Xử lý
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-2.5 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-content-primary">
                    Bản ghi vector không còn gốc
                  </span>
                  <Badge variant="danger">{data.orphanPointIds?.length ?? 0}</Badge>
                </div>
                {(data.orphanPointIds?.length ?? 0) === 0 ? (
                  <p className="text-content-secondary">Không có bản ghi dư thừa.</p>
                ) : (
                  <div className="max-h-60 space-y-1 overflow-y-auto">
                    {data.orphanPointIds!.map((pid) => (
                      <div
                        key={pid}
                        className="rounded border border-border bg-background/50 px-2.5 py-1.5 font-mono text-[11px] break-all"
                      >
                        {pid}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
