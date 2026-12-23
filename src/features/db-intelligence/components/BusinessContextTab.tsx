import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Database, Eye, GitBranch, Save, ShieldCheck } from 'lucide-react';
import { Badge, Button, Input, Select } from '@/components/ui';
import {
  dbIntelligenceService,
  type DbDataSourceSummary,
} from '@/services/dbIntelligenceService';
import { toast } from '@/stores/toastStore';

interface BusinessContextTabProps {
  sources: DbDataSourceSummary[];
}

function splitLinesOrComma(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function joinLines(items?: string[] | null): string {
  return (items ?? []).join('\n');
}

export const BusinessContextTab: React.FC<BusinessContextTabProps> = ({ sources }) => {
  const qc = useQueryClient();
  const [selectedSourceId, setSelectedSourceId] = useState<string>(sources[0]?.id ?? '');

  useEffect(() => {
    if (!selectedSourceId && sources.length > 0) {
      setSelectedSourceId(sources[0].id);
    }
  }, [sources, selectedSourceId]);

  // Level 1: Enterprise Business Context
  const { data: entCtx } = useQuery({
    queryKey: ['enterprise-business-context'],
    queryFn: () => dbIntelligenceService.getEnterpriseBusinessContext(),
  });

  // Level 2: DataSource Business Context
  const { data: dsCtx } = useQuery({
    queryKey: ['ds-business-context', selectedSourceId],
    queryFn: () => dbIntelligenceService.getDataSourceBusinessDictionary(selectedSourceId),
    enabled: Boolean(selectedSourceId),
  });

  // Compact AI Prompt Preview
  const { data: preview, refetch: refetchPreview } = useQuery({
    queryKey: ['business-context-ai-preview', selectedSourceId],
    queryFn: () => dbIntelligenceService.getBusinessContextAiPreview(selectedSourceId || undefined),
  });

  const [companyName, setCompanyName] = useState('Vinh Gia');
  const [overviewVi, setOverviewVi] = useState('');
  const [endToEndFlowVi, setEndToEndFlowVi] = useState('');
  const [entApprovalStatus, setEntApprovalStatus] = useState('Draft');
  const [entVerificationStatus, setEntVerificationStatus] = useState('OwnerProvided');

  const [dsBusinessName, setDsBusinessName] = useState('');
  const [dsPurpose, setDsPurpose] = useState('');
  const [dsDescription, setDsDescription] = useState('');
  const [dsDomains, setDsDomains] = useState('');
  const [dsAuthoritative, setDsAuthoritative] = useState('');
  const [dsExcluded, setDsExcluded] = useState('');
  const [dsEntityIdentity, setDsEntityIdentity] = useState('');
  const [dsUpstream, setDsUpstream] = useState('');
  const [dsDownstream, setDsDownstream] = useState('');
  const [dsCrossNotes, setDsCrossNotes] = useState('');
  const [dsRulesVi, setDsRulesVi] = useState('');
  const [dsApprovalStatus, setDsApprovalStatus] = useState('Draft');
  const [dsVerificationStatus, setDsVerificationStatus] = useState('OwnerProvided');

  useEffect(() => {
    if (!entCtx) return;
    setCompanyName(entCtx.companyName || 'Vinh Gia');
    setOverviewVi(entCtx.overviewVi ?? '');
    setEndToEndFlowVi(entCtx.endToEndBusinessFlowVi ?? '');
    setEntApprovalStatus(entCtx.approvalStatus || 'Draft');
    setEntVerificationStatus(entCtx.verificationStatus || 'OwnerProvided');
  }, [entCtx]);

  useEffect(() => {
    if (!dsCtx) return;
    setDsBusinessName(dsCtx.businessName ?? '');
    setDsPurpose(dsCtx.businessPurpose ?? '');
    setDsDescription(dsCtx.descriptionVi ?? '');
    setDsDomains(joinLines(dsCtx.businessDomains));
    setDsAuthoritative(joinLines(dsCtx.authoritativeBusinessConcepts));
    setDsExcluded(joinLines(dsCtx.excludedInterpretations));
    setDsEntityIdentity(dsCtx.entityIdentityNotes ?? '');
    setDsUpstream(joinLines(dsCtx.upstreamApplications));
    setDsDownstream(joinLines(dsCtx.downstreamApplications));
    setDsCrossNotes(dsCtx.crossSourceRelationshipNotes ?? '');
    setDsRulesVi(dsCtx.businessRulesVi ?? '');
    setDsApprovalStatus(dsCtx.approvalStatus || 'Draft');
    setDsVerificationStatus(dsCtx.verificationStatus || 'OwnerProvided');
  }, [dsCtx]);

  const saveEntMutation = useMutation({
    mutationFn: () =>
      dbIntelligenceService.upsertEnterpriseBusinessContext({
        companyName,
        overviewVi,
        endToEndBusinessFlowVi: endToEndFlowVi,
        verificationStatus: entVerificationStatus,
        approvalStatus: entApprovalStatus,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['enterprise-business-context'] });
      refetchPreview();
      toast.success('Đã lưu Ngữ cảnh nghiệp vụ doanh nghiệp (Level 1)');
    },
    onError: (err) => toast.error('Lưu thất bại', err instanceof Error ? err.message : undefined),
  });

  const saveDsMutation = useMutation({
    mutationFn: () =>
      dbIntelligenceService.upsertDataSourceBusinessDictionary(selectedSourceId, {
        businessName: dsBusinessName,
        businessPurpose: dsPurpose,
        descriptionVi: dsDescription,
        businessDomains: splitLinesOrComma(dsDomains),
        authoritativeBusinessConcepts: splitLinesOrComma(dsAuthoritative),
        excludedInterpretations: splitLinesOrComma(dsExcluded),
        entityIdentityNotes: dsEntityIdentity,
        upstreamApplications: splitLinesOrComma(dsUpstream),
        downstreamApplications: splitLinesOrComma(dsDownstream),
        crossSourceRelationshipNotes: dsCrossNotes,
        businessRulesVi: dsRulesVi,
        verificationStatus: dsVerificationStatus,
        approvalStatus: dsApprovalStatus,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ds-business-context', selectedSourceId] });
      refetchPreview();
      toast.success('Đã lưu Ngữ cảnh nghiệp vụ nguồn dữ liệu (Level 2)');
    },
    onError: (err) => toast.error('Lưu thất bại', err instanceof Error ? err.message : undefined),
  });

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 text-xs text-content-secondary">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div>
          <strong className="text-content-primary">Ngữ cảnh nghiệp vụ doanh nghiệp & Nguồn dữ liệu (P44D):</strong>{' '}
          Giúp AI tự hiểu mục đích của từng phần mềm (V-Sales, V-Production, HRM, WorkflowVG...), phân biệt bảng trùng tên
          và các nghiệp vụ dễ nhầm lẫn (VD: giá bán vs giá mua, kho chứng từ vs kho sản xuất) mà không cần hardcode keyword.
          Chỉ nội dung ở trạng thái <strong>Approved</strong> mới được gửi gọn vào ngữ cảnh AI — và <strong>không tự cấp quyền truy cập SQL</strong>.
        </div>
      </div>

      {/* Level 1: Enterprise Business Context */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-content-primary">
              Cấp 1 — Ngữ cảnh Doanh nghiệp & Bản đồ luồng liên phần mềm
            </h3>
            {entCtx && (
              <Badge variant={entCtx.approvalStatus === 'Approved' ? 'success' : 'outline'}>
                v{entCtx.version} · {entCtx.approvalStatus}
              </Badge>
            )}
          </div>
          <Button
            size="sm"
            onClick={() => saveEntMutation.mutate()}
            isLoading={saveEntMutation.isPending}
            leftIcon={<Save className="h-3.5 w-3.5" />}
          >
            Lưu Ngữ cảnh Doanh nghiệp
          </Button>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Input label="Tên doanh nghiệp" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <Select
            label="Mức độ xác minh bằng chứng"
            value={entVerificationStatus}
            onChange={(val) => setEntVerificationStatus(val)}
            options={[
              { value: 'OwnerProvided', label: 'OwnerProvided (Chủ dự án cung cấp)' },
              { value: 'BackendEvidence', label: 'BackendEvidence (Đối chiếu Source BE)' },
              { value: 'Verified', label: 'Verified (Đã kiểm chứng)' },
              { value: 'Conflicting', label: 'Conflicting (Cần rà soát xung đột)' },
            ]}
          />
          <Select
            label="Trạng thái phê duyệt (AI chỉ dùng Approved)"
            value={entApprovalStatus}
            onChange={(val) => setEntApprovalStatus(val)}
            options={[
              { value: 'Draft', label: 'Draft (Bản nháp — chưa gửi AI)' },
              { value: 'Approved', label: 'Approved (Chính thức cho AI)' },
            ]}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Tổng quan hoạt động doanh nghiệp
            </label>
            <textarea
              rows={3}
              value={overviewVi}
              onChange={(e) => setOverviewVi(e.target.value)}
              placeholder="VD: Vinh Gia vận hành tách biệt hệ thống Kinh doanh (V-Sales) và Sản xuất/Vật tư/Kho (V-Production)..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-content-primary focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Luồng nghiệp vụ tổng thể liên phần mềm (End-to-End)
            </label>
            <textarea
              rows={3}
              value={endToEndFlowVi}
              onChange={(e) => setEndToEndFlowVi(e.target.value)}
              placeholder="Khách hàng → V-Sales tiếp nhận đơn hàng → Chuyển sang V-Production triển khai phân xưởng, mua vật tư, nhập/xuất kho sản xuất → Giao hàng & chứng từ thanh toán tại V-Sales."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-content-primary focus:border-primary focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Level 2: DataSource Business Context */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-content-primary">
              Cấp 2 — Ngữ cảnh nghiệp vụ theo từng Nguồn dữ liệu SQL
            </h3>
            {dsCtx && (
              <Badge variant={dsCtx.approvalStatus === 'Approved' ? 'success' : 'outline'}>
                {dsCtx.dataSourceCode} · v{dsCtx.version} · {dsCtx.approvalStatus}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={selectedSourceId}
              onChange={(val) => setSelectedSourceId(val)}
              options={sources.map((s) => ({
                value: s.id,
                label: `${s.dataSourceCode} — ${s.databaseName}`,
              }))}
            />
            <Button
              size="sm"
              disabled={!selectedSourceId}
              onClick={() => saveDsMutation.mutate()}
              isLoading={saveDsMutation.isPending}
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              Lưu Ngữ cảnh Nguồn
            </Button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Input
            label="Tên nghiệp vụ của nguồn"
            value={dsBusinessName}
            onChange={(e) => setDsBusinessName(e.target.value)}
            placeholder="VD: Hệ thống Quản lý Sản xuất & Vật tư (V-Production)"
          />
          <Select
            label="Mức độ bằng chứng"
            value={dsVerificationStatus}
            onChange={(val) => setDsVerificationStatus(val)}
            options={[
              { value: 'OwnerProvided', label: 'OwnerProvided' },
              { value: 'SchemaEvidence', label: 'SchemaEvidence' },
              { value: 'BackendEvidence', label: 'BackendEvidence' },
              { value: 'Verified', label: 'Verified' },
            ]}
          />
          <Select
            label="Trạng thái phê duyệt"
            value={dsApprovalStatus}
            onChange={(val) => setDsApprovalStatus(val)}
            options={[
              { value: 'Draft', label: 'Draft (Chưa gửi AI)' },
              { value: 'Approved', label: 'Approved (Cung cấp cho AI)' },
            ]}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Mục đích tồn tại của Database (Business Purpose)
            </label>
            <textarea
              rows={2}
              value={dsPurpose}
              onChange={(e) => setDsPurpose(e.target.value)}
              placeholder="VD: Phục vụ quản lý sản xuất, kỹ thuật, BOM, mua vật tư, giá mua vật tư và kho sản xuất."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-content-primary focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Ghi chú định danh thực thể (Entity Identity Notes)
            </label>
            <textarea
              rows={2}
              value={dsEntityIdentity}
              onChange={(e) => setDsEntityIdentity(e.target.value)}
              placeholder="VD: Mã sản phẩm có thể trùng với V-Sales nhưng internal GUID và thuộc tính chi tiết KHÁC NHAU — không JOIN trực tiếp bằng GUID."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-content-primary focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Các nhóm chức năng / Domain (mỗi dòng 1 mục)
            </label>
            <textarea
              rows={3}
              value={dsDomains}
              onChange={(e) => setDsDomains(e.target.value)}
              placeholder={'Danh mục vật tư\nBOM & Định mức\nGiá mua vật tư\nKho sản xuất'}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-content-primary focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              Nguồn ưu tiên / Source of Truth cho khái niệm (mỗi dòng 1 mục)
            </label>
            <textarea
              rows={3}
              value={dsAuthoritative}
              onChange={(e) => setDsAuthoritative(e.target.value)}
              placeholder={'Giá mua vật tư\nBOM và định mức\nTồn kho sản xuất'}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-content-primary focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-content-secondary">
              KHÔNG được đánh đồng / Nhầm lẫn (Excluded Interpretations)
            </label>
            <textarea
              rows={3}
              value={dsExcluded}
              onChange={(e) => setDsExcluded(e.target.value)}
              placeholder={'Không phải giá bán khách hàng\nKhông mặc định là doanh số thực tế'}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-content-primary focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <Input
            label="Phần mềm đầu vào (Upstream)"
            value={dsUpstream}
            onChange={(e) => setDsUpstream(e.target.value)}
            placeholder="VD: V_SALES"
          />
          <Input
            label="Phần mềm đầu ra (Downstream)"
            value={dsDownstream}
            onChange={(e) => setDsDownstream(e.target.value)}
            placeholder="VD: V_SALES"
          />
          <Input
            label="Quy ước nghiệp vụ ngắn (Business Rules)"
            value={dsRulesVi}
            onChange={(e) => setDsRulesVi(e.target.value)}
            placeholder="VD: md_gia_san_pham chứa cả giá vật tư, phụ kiện và sản phẩm."
          />
        </div>

        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-content-secondary">
            <GitBranch className="h-3.5 w-3.5" /> Quan hệ liên phần mềm & Mô tả bổ sung
          </label>
          <textarea
            rows={2}
            value={dsCrossNotes}
            onChange={(e) => setDsCrossNotes(e.target.value)}
            placeholder="Mô tả mối quan hệ nghiệp vụ giữa nguồn này với các phần mềm khác bằng ngôn ngữ tự nhiên..."
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-content-primary focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Live Compact AI Preview */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-content-primary">
              Xem trước Ngữ cảnh gọn (Compact Prompt) mà AI sẽ nhận
            </h3>
          </div>
          {preview && (
            <div className="flex items-center gap-2 text-xs text-content-secondary">
              <Badge variant="outline">{preview.payloadUtf8Bytes} bytes</Badge>
              <Badge variant="outline">~{preview.estimatedTokens} tokens</Badge>
            </div>
          )}
        </div>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-3 font-mono text-[11px] text-content-secondary">
          {preview?.compactPromptPreview ?? 'Đang tải xem trước...'}
        </pre>
      </div>
    </div>
  );
};
