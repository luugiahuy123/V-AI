import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Eye, ShieldAlert, ShieldCheck, Square, Undo2 } from 'lucide-react';
import { Badge, Button, Input, Select } from '@/components/ui';
import {
  dbIntelligenceService,
  type BulkUpdateObjectAccessResult,
  type DbDataSourceSummary,
} from '@/services/dbIntelligenceService';
import { toast } from '@/stores/toastStore';

interface DataAccessGovernancePanelProps {
  sources: DbDataSourceSummary[];
}

export const DataAccessGovernancePanel: React.FC<DataAccessGovernancePanelProps> = ({ sources }) => {
  const queryClient = useQueryClient();
  const [selectedSourceId, setSelectedSourceId] = useState<string>(sources[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Approved' | 'Draft' | 'RESTRICTED'>('ALL');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewResult, setPreviewResult] = useState<BulkUpdateObjectAccessResult | null>(null);
  const [previewScopeAllPages, setPreviewScopeAllPages] = useState(false);

  const activeSourceId = selectedSourceId || sources[0]?.id || '';
  const activeSource = sources.find((s) => s.id === activeSourceId);

  const { data: coverage, isLoading: loadingCov } = useQuery({
    queryKey: ['db-access-semantic-coverage', activeSourceId],
    queryFn: () => dbIntelligenceService.getAccessVsSemanticCoverage(activeSourceId),
    enabled: !!activeSourceId,
  });

  const { data: objectsPage, isLoading: loadingObjs } = useQuery({
    queryKey: ['db-access-objects', activeSourceId, search, page],
    queryFn: () =>
      dbIntelligenceService.getSchemaObjects(activeSourceId, {
        search: search.trim() || undefined,
        page,
        pageSize: 50,
      }),
    enabled: !!activeSourceId,
  });

  const filteredItems = useMemo(() => {
    const list = objectsPage?.items ?? [];
    if (statusFilter === 'ALL') return list;
    if (statusFilter === 'RESTRICTED') {
      return list.filter(
        (o) =>
          o.dataClassification?.toUpperCase() === 'RESTRICTED' ||
          o.dataClassification?.toUpperCase() === 'CONFIDENTIAL',
      );
    }
    return list.filter((o) => (o.approvalStatus ?? 'Draft').toLowerCase() === statusFilter.toLowerCase());
  }, [objectsPage, statusFilter]);

  const bulkMutation = useMutation({
    mutationFn: (payload: {
      targetApprovalStatus: 'Approved' | 'Draft';
      previewOnly: boolean;
      selectAllMatchingFilter?: boolean;
    }) =>
      dbIntelligenceService.bulkUpdateObjectAccess(activeSourceId, {
        objectIds: payload.selectAllMatchingFilter ? [] : selectedIds,
        selectAllMatchingFilter: !!payload.selectAllMatchingFilter,
        filterSearch: search.trim() || undefined,
        filterApprovalStatus: statusFilter,
        targetApprovalStatus: payload.targetApprovalStatus,
        previewOnly: payload.previewOnly,
      }),
    onSuccess: (res, vars) => {
      if (res.previewOnly) {
        setPreviewResult(res);
        setPreviewScopeAllPages(!!vars.selectAllMatchingFilter);
        toast.info(
          vars.selectAllMatchingFilter ? 'Đã xem trước toàn bộ bộ lọc (xuyên mọi trang)' : 'Đã xem trước phạm vi',
          `${res.eligibleCount}/${res.requestedCount} bảng đủ điều kiện (${res.excludedSystemOrSensitiveCount} bảng hệ thống/nhạy cảm tự động loại trừ).`,
        );
      } else {
        setPreviewResult(null);
        setPreviewScopeAllPages(false);
        setSelectedIds([]);
        toast.success(
          res.targetApprovalStatus === 'Approved' ? 'Đã phê duyệt phạm vi khai thác' : 'Đã thu hồi về Draft',
          `Cập nhật thành công ${res.appliedCount} bảng/view (đã ghi audit log).`,
        );
        void queryClient.invalidateQueries({ queryKey: ['db-access-semantic-coverage', activeSourceId] });
        void queryClient.invalidateQueries({ queryKey: ['db-access-objects', activeSourceId] });
      }
    },
    onError: (err: unknown) => {
      toast.error('Cập nhật phạm vi thất bại', err instanceof Error ? err.message : 'Vui lòng thử lại.');
    },
  });

  const toggleSelect = (id: string) => {
    setPreviewResult(null);
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllEligibleOnPage = () => {
    setPreviewResult(null);
    const eligibleIds = filteredItems
      .filter(
        (o) =>
          o.dataClassification?.toUpperCase() !== 'RESTRICTED' &&
          o.dataClassification?.toUpperCase() !== 'CONFIDENTIAL' &&
          !o.objectName.toLowerCase().startsWith('sys_') &&
          !o.objectName.toLowerCase().startsWith('backup_') &&
          !o.objectName.toLowerCase().startsWith('stg_'),
      )
      .map((o) => o.id);
    setSelectedIds(eligibleIds);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-content-primary">
              Phạm vi khai thác dữ liệu AI (Quản trị tập trung Layer C vs Layer D)
            </h3>
            <p className="mt-0.5 text-xs text-content-secondary">
              Phê duyệt phạm vi bảng/view được phép khai thác (Layer C) độc lập với Từ điển ngữ nghĩa cột (Layer D). Hệ
              thống tự động chặn phê duyệt hàng loạt bảng hệ thống/nhạy cảm và không thay đổi quyền SQL Server hay Cloud Policy.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={activeSourceId}
              onChange={(val) => {
                setSelectedSourceId(val);
                setSelectedIds([]);
                setPreviewResult(null);
                setPage(1);
              }}
              options={sources.map((s) => ({
                value: s.id,
                label: `${s.dataSourceCode} — ${s.databaseName}`,
              }))}
            />
            {activeSource && (
              <>
                <Badge variant={activeSource.readOnlyVerificationStatus === 'Verified' ? 'success' : 'warning'}>
                  {activeSource.readOnlyVerificationStatus}
                </Badge>
                <Badge variant={activeSource.defaultCloudPolicy === 'CLOUD_APPROVED' ? 'primary' : 'outline'}>
                  {activeSource.defaultCloudPolicy}
                </Badge>
              </>
            )}
          </div>
        </div>

        {/* Access vs Semantic Coverage Summary Cards */}
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-6">
          <div className="rounded-lg border border-border bg-background/60 p-3">
            <div className="text-[11px] text-content-secondary">Tổng bảng/view (v{coverage?.activeSchemaVersion ?? 0})</div>
            <div className="mt-1 text-lg font-bold text-content-primary">
              {loadingCov ? '…' : coverage?.totalDiscoveredObjects ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
            <div className="text-[11px] text-emerald-800">Layer C: Đã duyệt (Approved)</div>
            <div className="mt-1 text-lg font-bold text-emerald-700">
              {loadingCov ? '…' : coverage?.accessApprovedObjects ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
            <div className="text-[11px] text-amber-800">Layer C: Nháp (Draft)</div>
            <div className="mt-1 text-lg font-bold text-amber-700">
              {loadingCov ? '…' : coverage?.accessDraftOrPendingObjects ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3">
            <div className="text-[11px] text-rose-800">Hệ thống / Nhạy cảm (Loại trừ)</div>
            <div className="mt-1 text-lg font-bold text-rose-700">
              {loadingCov ? '…' : coverage?.systemOrSensitiveExcludedObjects ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3">
            <div className="text-[11px] text-sky-800">Layer D: Cột đã có Từ điển</div>
            <div className="mt-1 text-lg font-bold text-sky-700">
              {loadingCov ? '…' : `${coverage?.columnsWithApprovedDictionary ?? 0}/${coverage?.totalAuthorizedColumns ?? 0}`}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-3">
            <div className="text-[11px] text-content-secondary">Thiếu mapping / Conflict</div>
            <div className="mt-1 text-lg font-bold text-content-primary">
              {loadingCov ? '…' : `${coverage?.columnsMissingValueMappings ?? 0} / ${coverage?.columnsWithConflicts ?? 0}`}
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Bulk Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm tên bảng/view (vd: vat_tu, gia, bao_gia)..."
            className="w-64"
          />
          <Select
            value={statusFilter}
            onChange={(val) => setStatusFilter(val as 'ALL' | 'Approved' | 'Draft' | 'RESTRICTED')}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'Approved', label: 'Đã duyệt (Approved)' },
              { value: 'Draft', label: 'Nháp (Draft)' },
              { value: 'RESTRICTED', label: 'Restricted / Confidential' },
            ]}
          />
          <Button type="button" size="sm" variant="outline" onClick={selectAllEligibleOnPage}>
            Chọn tất cả bảng đủ điều kiện (trang này)
          </Button>
          {selectedIds.length > 0 && (
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
              Bỏ chọn ({selectedIds.length})
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={bulkMutation.isPending}
            onClick={() =>
              bulkMutation.mutate({
                targetApprovalStatus: 'Approved',
                previewOnly: true,
                selectAllMatchingFilter: true,
              })
            }
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            Xem trước TẤT CẢ theo bộ lọc (xuyên mọi trang)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={selectedIds.length === 0 || bulkMutation.isPending}
            onClick={() => bulkMutation.mutate({ targetApprovalStatus: 'Approved', previewOnly: true })}
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            Xem trước mục đã chọn ({selectedIds.length})
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={selectedIds.length === 0 || bulkMutation.isPending}
            onClick={() => bulkMutation.mutate({ targetApprovalStatus: 'Approved', previewOnly: false })}
          >
            <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
            Phê duyệt hàng loạt
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={selectedIds.length === 0 || bulkMutation.isPending}
            onClick={() => bulkMutation.mutate({ targetApprovalStatus: 'Draft', previewOnly: false })}
          >
            <Undo2 className="mr-1.5 h-3.5 w-3.5" />
            Thu hồi về Draft
          </Button>
        </div>
      </div>

      {/* Preview Result Banner */}
      {previewResult && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="h-4 w-4" />
              Kết quả xem trước ({previewScopeAllPages ? 'XUYÊN MỌI TRANG theo bộ lọc' : 'Các mục đã chọn'} — chưa thay đổi DB):{' '}
              {previewResult.eligibleCount}/{previewResult.requestedCount} bảng đủ điều kiện phê duyệt,{' '}
              {previewResult.excludedSystemOrSensitiveCount} bảng hệ thống/nhạy cảm bị loại trừ.
            </div>
            {previewScopeAllPages && previewResult.eligibleCount > 0 && (
              <Button
                type="button"
                size="sm"
                disabled={bulkMutation.isPending}
                onClick={() =>
                  bulkMutation.mutate({
                    targetApprovalStatus: 'Approved',
                    previewOnly: false,
                    selectAllMatchingFilter: true,
                  })
                }
              >
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                Xác nhận duyệt {previewResult.eligibleCount} bảng (xuyên mọi trang)
              </Button>
            )}
          </div>
          {previewResult.excludedObjectNames.length > 0 && (
            <div className="mt-1 font-mono text-[11px]">
              Bị loại trừ ({previewResult.excludedObjectNames.length}): {previewResult.excludedObjectNames.slice(0, 15).join(', ')}
              {previewResult.excludedObjectNames.length > 15 ? '…' : ''}
            </div>
          )}
        </div>
      )}

      {/* Objects Table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-surface-muted text-[11px] uppercase text-content-secondary">
            <tr>
              <th className="w-10 px-3 py-2.5">Chọn</th>
              <th className="px-3 py-2.5">Bảng / View</th>
              <th className="px-3 py-2.5">Loại</th>
              <th className="px-3 py-2.5">Tên nghiệp vụ</th>
              <th className="px-3 py-2.5">Số cột</th>
              <th className="px-3 py-2.5">Phân loại dữ liệu</th>
              <th className="px-3 py-2.5">Trạng thái truy cập (Layer C)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loadingObjs ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-content-secondary">
                  Đang tải danh sách bảng/view…
                </td>
              </tr>
            ) : filteredItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-content-secondary">
                  Không có bảng/view nào khớp bộ lọc.
                </td>
              </tr>
            ) : (
              filteredItems.map((obj) => {
                const checked = selectedIds.includes(obj.id);
                const isApproved = (obj.approvalStatus ?? '').toLowerCase() === 'approved';
                return (
                  <tr key={obj.id} className="hover:bg-background/50">
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => toggleSelect(obj.id)}
                        className="text-primary hover:opacity-80"
                        aria-label={`Chọn ${obj.schemaName}.${obj.objectName}`}
                      >
                        {checked ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-content-secondary" />}
                      </button>
                    </td>
                    <td className="px-3 py-2 font-mono font-medium text-content-primary">
                      {obj.schemaName}.{obj.objectName}
                    </td>
                    <td className="px-3 py-2 text-content-secondary">{obj.objectType}</td>
                    <td className="px-3 py-2 text-content-primary">{obj.businessName || '—'}</td>
                    <td className="px-3 py-2 text-content-secondary">{obj.columnCount}</td>
                    <td className="px-3 py-2">
                      <Badge
                        variant={
                          obj.dataClassification === 'RESTRICTED' || obj.dataClassification === 'CONFIDENTIAL'
                            ? 'danger'
                            : 'outline'
                        }
                      >
                        {obj.dataClassification || 'INTERNAL'}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant={isApproved ? 'success' : 'warning'}>
                        {isApproved ? 'Approved' : obj.approvalStatus || 'Draft'}
                      </Badge>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {objectsPage && objectsPage.total > 50 && (
        <div className="flex items-center justify-between text-xs text-content-secondary">
          <span>
            Trang {page} / {Math.max(1, Math.ceil(objectsPage.total / 50))} (Tổng {objectsPage.total} bảng/view)
          </span>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Trang trước
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page * 50 >= objectsPage.total}
              onClick={() => setPage((p) => p + 1)}
            >
              Trang sau
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
