import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Link2, Plus, RefreshCw, Scale, ShieldAlert, XCircle } from 'lucide-react';
import { Badge, Button, Input, Modal, Select } from '@/components/ui';
import { dbIntelligenceService, type DbDataSourceSummary } from '@/services/dbIntelligenceService';
import { toast } from '@/stores/toastStore';

type SubTab = 'entities' | 'mappings' | 'relationships' | 'units';
type ModalKind = null | 'entity' | 'mapping' | 'relationship' | 'unit';

interface Props {
  sources?: DbDataSourceSummary[];
}

export const CrossSourceGovernanceTab: React.FC<Props> = ({ sources = [] }) => {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState<SubTab>('mappings');
  const [modalKind, setModalKind] = useState<ModalKind>(null);

  // Form states
  const [ceForm, setCeForm] = useState({ entityType: 'Product', canonicalCode: '', canonicalName: '', companyCode: 'VG-HCM', standardUnitOfMeasure: 'Piece', description: '' });
  const [mapForm, setMapForm] = useState({ canonicalEntityId: '', dataSourceId: '', companyCode: 'VG-HCM', sourceEntityCode: '', sourceLocalId: '', mappingMethod: 'AdminApprovedAlias' });
  const [relForm, setRelForm] = useState({
    relationshipCode: '', relationshipName: '', sourceDatasetId: '', targetDatasetId: '',
    canonicalEntityType: 'Product', sourceKeyColumn: 'ProductCode', targetKeyColumn: 'MfgProductCode',
    cardinality: 'OneToOne', grainCompatibilityRule: 'AggregateBeforeJoin', unitConversionPolicy: 'RequireCanonicalUnit', maxAllowedFreshnessLagHours: 48,
  });
  const [unitForm, setUnitForm] = useState({ canonicalEntityId: '', fromUnit: 'Box', toUnit: 'Piece', conversionFactor: '10', precisionDecimals: '4' });

  const entitiesQ = useQuery({ queryKey: ['cs-canonical-entities'], queryFn: () => dbIntelligenceService.listCanonicalEntities() });
  const mappingsQ = useQuery({ queryKey: ['cs-mappings'], queryFn: () => dbIntelligenceService.listSourceEntityMappings() });
  const relsQ = useQuery({ queryKey: ['cs-relationships'], queryFn: () => dbIntelligenceService.listCrossSourceRelationships() });
  const unitsQ = useQuery({ queryKey: ['cs-unit-conversions'], queryFn: () => dbIntelligenceService.listUnitConversions() });
  const datasetsQ = useQuery({ queryKey: ['semantic-datasets-all'], queryFn: () => dbIntelligenceService.getDatasets() });

  const createCeMut = useMutation({
    mutationFn: () => dbIntelligenceService.createCanonicalEntity({
      entityType: ceForm.entityType,
      canonicalCode: ceForm.canonicalCode.trim(),
      canonicalName: ceForm.canonicalName.trim(),
      companyCode: ceForm.companyCode.trim() || undefined,
      standardUnitOfMeasure: ceForm.standardUnitOfMeasure.trim() || undefined,
      description: ceForm.description.trim() || undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cs-canonical-entities'] });
      setModalKind(null);
      setCeForm({ entityType: 'Product', canonicalCode: '', canonicalName: '', companyCode: 'VG-HCM', standardUnitOfMeasure: 'Piece', description: '' });
      toast.success('Đã tạo thực thể chuẩn hóa (Canonical Entity).');
    },
    onError: (err) => toast.error('Không thể tạo thực thể chuẩn hóa', err instanceof Error ? err.message : undefined),
  });

  const createMapMut = useMutation({
    mutationFn: () => dbIntelligenceService.createSourceEntityMapping({
      canonicalEntityId: mapForm.canonicalEntityId,
      dataSourceId: mapForm.dataSourceId,
      companyCode: mapForm.companyCode.trim() || undefined,
      sourceEntityCode: mapForm.sourceEntityCode.trim(),
      sourceLocalId: mapForm.sourceLocalId.trim() || undefined,
      mappingMethod: mapForm.mappingMethod,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cs-mappings'] });
      setModalKind(null);
      toast.success('Đã tạo ánh xạ (Draft/Candidate) — cần quản trị viên duyệt thủ công để kích hoạt.');
    },
    onError: (err) => toast.error('Không thể tạo ánh xạ nguồn', err instanceof Error ? err.message : undefined),
  });

  const createRelMut = useMutation({
    mutationFn: () => dbIntelligenceService.createCrossSourceRelationship({
      relationshipCode: relForm.relationshipCode.trim(),
      relationshipName: relForm.relationshipName.trim(),
      sourceDatasetId: relForm.sourceDatasetId,
      targetDatasetId: relForm.targetDatasetId,
      canonicalEntityType: relForm.canonicalEntityType,
      sourceKeyColumn: relForm.sourceKeyColumn.trim(),
      targetKeyColumn: relForm.targetKeyColumn.trim(),
      compositeScopeColumns: ['CompanyCode'],
      cardinality: relForm.cardinality,
      grainCompatibilityRule: relForm.grainCompatibilityRule,
      unitConversionPolicy: relForm.unitConversionPolicy,
      maxAllowedFreshnessLagHours: Number(relForm.maxAllowedFreshnessLagHours) || 48,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cs-relationships'] });
      setModalKind(null);
      toast.success('Đã tạo quan hệ liên nguồn (Draft) — cần duyệt (Approve) trước khi sử dụng.');
    },
    onError: (err) => toast.error('Không thể tạo quan hệ liên nguồn', err instanceof Error ? err.message : undefined),
  });

  const createUnitMut = useMutation({
    mutationFn: () => dbIntelligenceService.createUnitConversion({
      canonicalEntityId: unitForm.canonicalEntityId || null,
      fromUnit: unitForm.fromUnit.trim(),
      toUnit: unitForm.toUnit.trim(),
      conversionFactor: Number(unitForm.conversionFactor),
      precisionDecimals: Number(unitForm.precisionDecimals) || 4,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cs-unit-conversions'] });
      setModalKind(null);
      toast.success('Đã tạo quy tắc quy đổi đơn vị (Draft) — cần duyệt để kích hoạt.');
    },
    onError: (err) => toast.error('Không thể tạo quy đổi đơn vị', err instanceof Error ? err.message : undefined),
  });

  const reviewMappingMut = useMutation({
    mutationFn: (args: { id: string; decision: 'Approve' | 'Revoke' }) =>
      dbIntelligenceService.reviewSourceEntityMapping(args.id, args.decision),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cs-mappings'] }); toast.success('Đã cập nhật trạng thái ánh xạ.'); },
    onError: (err) => toast.error('Không thể duyệt ánh xạ', err instanceof Error ? err.message : undefined),
  });

  const reviewRelMut = useMutation({
    mutationFn: (args: { id: string; decision: 'Approve' | 'Revoke' }) =>
      dbIntelligenceService.reviewCrossSourceRelationship(args.id, args.decision),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cs-relationships'] }); toast.success('Đã cập nhật trạng thái quan hệ liên nguồn.'); },
    onError: (err) => toast.error('Không thể duyệt quan hệ', err instanceof Error ? err.message : undefined),
  });

  const reviewUnitMut = useMutation({
    mutationFn: (args: { id: string; decision: 'Approve' | 'Revoke' }) =>
      dbIntelligenceService.reviewUnitConversion(args.id, args.decision),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cs-unit-conversions'] }); toast.success('Đã cập nhật quy tắc quy đổi đơn vị.'); },
    onError: (err) => toast.error('Không thể duyệt quy đổi', err instanceof Error ? err.message : undefined),
  });

  const statusBadge = (s: string) => {
    if (s === 'Approved' || s === 'Active') return <Badge variant="success">{s}</Badge>;
    if (s === 'Revoked') return <Badge variant="danger">{s}</Badge>;
    return <Badge variant="warning">{s}</Badge>;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0E6481]/20 bg-[#0E6481]/5 p-4 text-xs text-content-secondary">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0E6481]" />
          <div>
            <div className="font-semibold text-[#0E6481]">Quản trị Liên nguồn SQL (Phase 11.8 – 11.9 · Zero Linked Server)</div>
            <p className="mt-0.5">
              Mọi ánh xạ, quan hệ liên nguồn và quy đổi đơn vị mới tạo đều khởi tạo ở trạng thái <b>Draft/Candidate</b> (không tự động duyệt). Chỉ bản ghi <b>Approved</b> mới được phép dùng ở runtime.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => { entitiesQ.refetch(); mappingsQ.refetch(); relsQ.refetch(); unitsQ.refetch(); }}>
            Làm mới
          </Button>
          <Button
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => setModalKind(subTab === 'entities' ? 'entity' : subTab === 'mappings' ? 'mapping' : subTab === 'relationships' ? 'relationship' : 'unit')}
          >
            {subTab === 'entities' ? 'Thêm thực thể chuẩn' : subTab === 'mappings' ? 'Thêm ánh xạ nguồn' : subTab === 'relationships' ? 'Thêm quan hệ liên nguồn' : 'Thêm quy đổi đơn vị'}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'mappings' as const, label: `Ánh xạ định danh (${mappingsQ.data?.length ?? 0})` },
          { id: 'relationships' as const, label: `Quan hệ liên nguồn (${relsQ.data?.length ?? 0})` },
          { id: 'entities' as const, label: `Thực thể chuẩn hóa (${entitiesQ.data?.length ?? 0})` },
          { id: 'units' as const, label: `Quy đổi đơn vị (${unitsQ.data?.length ?? 0})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === t.id ? 'bg-[#0E6481] text-white' : 'border border-border bg-surface text-content-secondary hover:text-content-primary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'mappings' && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
              <tr>
                <th className="px-3 py-2.5">Thực thể chuẩn</th>
                <th className="px-3 py-2.5">Nguồn SQL</th>
                <th className="px-3 py-2.5">Mã nguồn / Công ty</th>
                <th className="px-3 py-2.5">Phương thức / Ver</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-3 py-2.5 text-right">Phê duyệt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(mappingsQ.data ?? []).map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-2.5"><div className="font-semibold text-content-primary">{m.canonicalCode}</div><div className="text-[11px] text-content-secondary">{m.canonicalName}</div></td>
                  <td className="px-3 py-2.5 font-mono">{m.dataSourceCode}</td>
                  <td className="px-3 py-2.5"><span className="font-mono font-medium">{m.sourceEntityCode}</span>{m.companyCode && <span className="ml-1.5 text-[11px] text-content-secondary">({m.companyCode})</span>}</td>
                  <td className="px-3 py-2.5 text-content-secondary">{m.mappingMethod} · v{m.version}</td>
                  <td className="px-3 py-2.5">{statusBadge(m.approvalStatus)}</td>
                  <td className="px-3 py-2.5 text-right">
                    {m.approvalStatus !== 'Approved' ? (
                      <Button size="sm" variant="outline" leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />} onClick={() => reviewMappingMut.mutate({ id: m.id, decision: 'Approve' })}>Duyệt</Button>
                    ) : (
                      <Button size="sm" variant="outline" leftIcon={<XCircle className="h-3.5 w-3.5 text-danger" />} onClick={() => reviewMappingMut.mutate({ id: m.id, decision: 'Revoke' })}>Thu hồi</Button>
                    )}
                  </td>
                </tr>
              ))}
              {(mappingsQ.data ?? []).length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-content-secondary">Chưa có ánh xạ định danh nguồn nào.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'relationships' && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
              <tr>
                <th className="px-3 py-2.5">Mã quan hệ</th>
                <th className="px-3 py-2.5">Nguồn trái → Nguồn phải</th>
                <th className="px-3 py-2.5">Khóa & Phạm vi</th>
                <th className="px-3 py-2.5">Chính sách</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-3 py-2.5 text-right">Phê duyệt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(relsQ.data ?? []).map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2.5"><div className="flex items-center gap-1.5 font-semibold text-content-primary"><Link2 className="h-3.5 w-3.5 text-[#0E6481]" />{r.relationshipCode}</div><div className="text-[11px] text-content-secondary">{r.relationshipName}</div></td>
                  <td className="px-3 py-2.5 font-mono text-[11px]">{r.sourceDataSourceCode}.{r.sourceDatasetCode} → {r.targetDataSourceCode}.{r.targetDatasetCode}</td>
                  <td className="px-3 py-2.5 text-[11px]">{r.sourceKeyColumn} ↔ {r.targetKeyColumn} ({r.compositeScopeColumns.join(', ')})</td>
                  <td className="px-3 py-2.5 text-[11px] text-content-secondary">{r.cardinality} · {r.unitConversionPolicy} · Lag ≤ {r.maxAllowedFreshnessLagHours}h</td>
                  <td className="px-3 py-2.5">{statusBadge(r.approvalStatus)}</td>
                  <td className="px-3 py-2.5 text-right">
                    {r.approvalStatus !== 'Approved' ? (
                      <Button size="sm" variant="outline" onClick={() => reviewRelMut.mutate({ id: r.id, decision: 'Approve' })}>Duyệt</Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => reviewRelMut.mutate({ id: r.id, decision: 'Revoke' })}>Thu hồi</Button>
                    )}
                  </td>
                </tr>
              ))}
              {(relsQ.data ?? []).length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-content-secondary">Chưa có quan hệ liên nguồn nào được cấu hình.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'entities' && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
              <tr>
                <th className="px-3 py-2.5">Loại</th>
                <th className="px-3 py-2.5">Mã chuẩn hóa</th>
                <th className="px-3 py-2.5">Tên nghiệp vụ</th>
                <th className="px-3 py-2.5">Công ty</th>
                <th className="px-3 py-2.5">ĐVT chuẩn</th>
                <th className="px-3 py-2.5">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(entitiesQ.data ?? []).map((e) => (
                <tr key={e.id}>
                  <td className="px-3 py-2.5 font-medium">{e.entityType}</td>
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#0E6481]">{e.canonicalCode}</td>
                  <td className="px-3 py-2.5">{e.canonicalName}</td>
                  <td className="px-3 py-2.5">{e.companyCode ?? 'Toàn hệ thống'}</td>
                  <td className="px-3 py-2.5">{e.standardUnitOfMeasure ?? '—'}</td>
                  <td className="px-3 py-2.5">{statusBadge(e.status)}</td>
                </tr>
              ))}
              {(entitiesQ.data ?? []).length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-content-secondary">Chưa có thực thể chuẩn hóa nào.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'units' && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
              <tr>
                <th className="px-3 py-2.5">Phạm vi sản phẩm</th>
                <th className="px-3 py-2.5">Quy đổi</th>
                <th className="px-3 py-2.5">Hệ số</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-3 py-2.5 text-right">Phê duyệt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(unitsQ.data ?? []).map((u) => (
                <tr key={u.id}>
                  <td className="px-3 py-2.5 font-mono">{u.canonicalCode ?? 'Dùng chung (Generic)'}</td>
                  <td className="px-3 py-2.5"><span className="inline-flex items-center gap-1 font-semibold"><Scale className="h-3.5 w-3.5 text-[#0E6481]" />1 {u.fromUnit} = {u.conversionFactor} {u.toUnit}</span></td>
                  <td className="px-3 py-2.5 font-mono">{u.conversionFactor}</td>
                  <td className="px-3 py-2.5">{statusBadge(u.approvalStatus)}</td>
                  <td className="px-3 py-2.5 text-right">
                    {u.approvalStatus !== 'Approved' ? (
                      <Button size="sm" variant="outline" onClick={() => reviewUnitMut.mutate({ id: u.id, decision: 'Approve' })}>Duyệt</Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => reviewUnitMut.mutate({ id: u.id, decision: 'Revoke' })}>Thu hồi</Button>
                    )}
                  </td>
                </tr>
              ))}
              {(unitsQ.data ?? []).length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-content-secondary">Chưa có quy tắc quy đổi đơn vị tính nào.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal 1: Create Canonical Entity */}
      <Modal open={modalKind === 'entity'} onClose={() => setModalKind(null)} title="Thêm thực thể chuẩn hóa (Canonical Entity)">
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Loại thực thể" value={ceForm.entityType} onChange={(v) => setCeForm({ ...ceForm, entityType: v })}
              options={[{ value: 'Product', label: 'Product' }, { value: 'Company', label: 'Company' }, { value: 'Warehouse', label: 'Warehouse' }, { value: 'Material', label: 'Material' }, { value: 'UnitOfMeasure', label: 'UnitOfMeasure' }]} />
            <Input label="Mã công ty (Scope)" value={ceForm.companyCode} onChange={(e) => setCeForm({ ...ceForm, companyCode: e.target.value })} placeholder="VG-HCM" />
          </div>
          <Input label="Mã chuẩn hóa (Canonical Code) *" value={ceForm.canonicalCode} onChange={(e) => setCeForm({ ...ceForm, canonicalCode: e.target.value })} placeholder="VD: PROD-66-00500" />
          <Input label="Tên nghiệp vụ *" value={ceForm.canonicalName} onChange={(e) => setCeForm({ ...ceForm, canonicalName: e.target.value })} placeholder="VD: Vật tư công nghiệp 66-00500" />
          <Input label="Đơn vị tính chuẩn" value={ceForm.standardUnitOfMeasure} onChange={(e) => setCeForm({ ...ceForm, standardUnitOfMeasure: e.target.value })} placeholder="Piece / Kg / Box" />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalKind(null)}>Hủy</Button>
            <Button isLoading={createCeMut.isPending} disabled={!ceForm.canonicalCode.trim() || !ceForm.canonicalName.trim()} onClick={() => createCeMut.mutate()}>Tạo thực thể</Button>
          </div>
        </div>
      </Modal>

      {/* Modal 2: Create Source Entity Mapping */}
      <Modal open={modalKind === 'mapping'} onClose={() => setModalKind(null)} title="Thêm ánh xạ định danh nguồn (Draft/Candidate)">
        <div className="space-y-3 text-xs">
          <Select label="Thực thể chuẩn hóa *" value={mapForm.canonicalEntityId} onChange={(v) => setMapForm({ ...mapForm, canonicalEntityId: v })}
            options={[{ value: '', label: '— Chọn thực thể chuẩn —' }, ...(entitiesQ.data ?? []).map((e) => ({ value: e.id, label: `${e.canonicalCode} — ${e.canonicalName}` }))]} />
          <Select label="Nguồn SQL *" value={mapForm.dataSourceId} onChange={(v) => setMapForm({ ...mapForm, dataSourceId: v })}
            options={[{ value: '', label: '— Chọn nguồn SQL —' }, ...sources.map((s) => ({ value: s.id, label: `${s.dataSourceCode} (${s.databaseName})` }))]} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Mã tại nguồn (SourceEntityCode) *" value={mapForm.sourceEntityCode} onChange={(e) => setMapForm({ ...mapForm, sourceEntityCode: e.target.value })} placeholder="VD: PRD-66-00500-A" />
            <Input label="Mã công ty" value={mapForm.companyCode} onChange={(e) => setMapForm({ ...mapForm, companyCode: e.target.value })} placeholder="VG-HCM" />
          </div>
          <Select label="Phương thức ánh xạ" value={mapForm.mappingMethod} onChange={(v) => setMapForm({ ...mapForm, mappingMethod: v })}
            options={[{ value: 'AdminApprovedAlias', label: 'AdminApprovedAlias (Draft)' }, { value: 'ExactApprovedCode', label: 'ExactApprovedCode (Draft)' }, { value: 'AiSuggestedCandidate', label: 'AiSuggestedCandidate (Candidate)' }]} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalKind(null)}>Hủy</Button>
            <Button isLoading={createMapMut.isPending} disabled={!mapForm.canonicalEntityId || !mapForm.dataSourceId || !mapForm.sourceEntityCode.trim()} onClick={() => createMapMut.mutate()}>Tạo ánh xạ (Chờ duyệt)</Button>
          </div>
        </div>
      </Modal>

      {/* Modal 3: Create Cross-Source Relationship */}
      <Modal open={modalKind === 'relationship'} onClose={() => setModalKind(null)} title="Thêm quan hệ liên nguồn (Draft)">
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Mã quan hệ *" value={relForm.relationshipCode} onChange={(e) => setRelForm({ ...relForm, relationshipCode: e.target.value })} placeholder="REL_SALES_PROD_INV" />
            <Input label="Tên quan hệ *" value={relForm.relationshipName} onChange={(e) => setRelForm({ ...relForm, relationshipName: e.target.value })} placeholder="Sales -> Production Inventory" />
          </div>
          <Select label="Dataset Nguồn trái *" value={relForm.sourceDatasetId} onChange={(v) => setRelForm({ ...relForm, sourceDatasetId: v })}
            options={[{ value: '', label: '— Chọn Source Dataset —' }, ...(datasetsQ.data ?? []).map((d) => ({ value: d.id, label: `${d.datasetCode} — ${d.datasetName}` }))]} />
          <Select label="Dataset Nguồn phải *" value={relForm.targetDatasetId} onChange={(v) => setRelForm({ ...relForm, targetDatasetId: v })}
            options={[{ value: '', label: '— Chọn Target Dataset —' }, ...(datasetsQ.data ?? []).map((d) => ({ value: d.id, label: `${d.datasetCode} — ${d.datasetName}` }))]} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Cột khóa trái *" value={relForm.sourceKeyColumn} onChange={(e) => setRelForm({ ...relForm, sourceKeyColumn: e.target.value })} />
            <Input label="Cột khóa phải *" value={relForm.targetKeyColumn} onChange={(e) => setRelForm({ ...relForm, targetKeyColumn: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Cardinality" value={relForm.cardinality} onChange={(v) => setRelForm({ ...relForm, cardinality: v })}
              options={[{ value: 'OneToOne', label: 'OneToOne' }, { value: 'OneToMany', label: 'OneToMany' }, { value: 'ManyToOne', label: 'ManyToOne' }]} />
            <Select label="Chính sách đơn vị tính" value={relForm.unitConversionPolicy} onChange={(v) => setRelForm({ ...relForm, unitConversionPolicy: v })}
              options={[{ value: 'RequireCanonicalUnit', label: 'RequireCanonicalUnit' }, { value: 'ExactUnitMatchOnly', label: 'ExactUnitMatchOnly' }]} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalKind(null)}>Hủy</Button>
            <Button isLoading={createRelMut.isPending} disabled={!relForm.relationshipCode.trim() || !relForm.sourceDatasetId || !relForm.targetDatasetId} onClick={() => createRelMut.mutate()}>Tạo quan hệ (Draft)</Button>
          </div>
        </div>
      </Modal>

      {/* Modal 4: Create Unit Conversion */}
      <Modal open={modalKind === 'unit'} onClose={() => setModalKind(null)} title="Thêm quy đổi đơn vị tính (Draft)">
        <div className="space-y-3 text-xs">
          <Select label="Phạm vi sản phẩm (để trống = dùng chung)" value={unitForm.canonicalEntityId} onChange={(v) => setUnitForm({ ...unitForm, canonicalEntityId: v })}
            options={[{ value: '', label: '— Dùng chung (Generic) —' }, ...(entitiesQ.data ?? []).map((e) => ({ value: e.id, label: `${e.canonicalCode} — ${e.canonicalName}` }))]} />
          <div className="grid grid-cols-3 gap-3">
            <Input label="Từ đơn vị *" value={unitForm.fromUnit} onChange={(e) => setUnitForm({ ...unitForm, fromUnit: e.target.value })} placeholder="Box" />
            <Input label="Sang đơn vị *" value={unitForm.toUnit} onChange={(e) => setUnitForm({ ...unitForm, toUnit: e.target.value })} placeholder="Piece" />
            <Input label="Hệ số *" type="number" step="any" value={unitForm.conversionFactor} onChange={(e) => setUnitForm({ ...unitForm, conversionFactor: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalKind(null)}>Hủy</Button>
            <Button isLoading={createUnitMut.isPending} disabled={!unitForm.fromUnit.trim() || !unitForm.toUnit.trim() || Number(unitForm.conversionFactor) <= 0} onClick={() => createUnitMut.mutate()}>Tạo quy đổi (Draft)</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
