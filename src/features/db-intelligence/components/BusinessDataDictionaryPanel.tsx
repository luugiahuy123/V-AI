import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCheck,
  Code2,
  Database,
  History,
  Plus,
  RefreshCw,
  Sparkles,
  Table2,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Badge, Button, Input, Select } from '@/components/ui';
import {
  dbIntelligenceService,
  type ColumnValueMapping,
  type DbSchemaColumn,
  type DbSchemaObjectDetail,
} from '@/services/dbIntelligenceService';
import { AutonomousKnowledgeDiscoverySection } from './AutonomousKnowledgeDiscoverySection';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';

interface BusinessDataDictionaryPanelProps {
  dataSourceId: string;
  dataSourceCode: string;
  objectDetail?: DbSchemaObjectDetail;
  columns: DbSchemaColumn[];
  selectedColumnName: string;
  onSelectColumnName: (colName: string) => void;
}

type DictScope = 'datasource' | 'table' | 'column' | 'discovery';

const splitList = (raw: string): string[] =>
  raw
    .split(/[,;|]/)
    .map((s) => s.trim())
    .filter(Boolean);

const joinList = (items?: string[] | null): string => (items && items.length > 0 ? items.join(', ') : '');

export const BusinessDataDictionaryPanel: React.FC<BusinessDataDictionaryPanelProps> = ({
  dataSourceId,
  dataSourceCode,
  objectDetail,
  columns,
  selectedColumnName,
  onSelectColumnName,
}) => {
  const qc = useQueryClient();
  const [scope, setScope] = useState<DictScope>(selectedColumnName ? 'column' : 'table');
  const [showVersions, setShowVersions] = useState(false);

  const schemaName = objectDetail?.summary.schemaName;
  const objectName = objectDetail?.summary.objectName;

  const activeColumn = useMemo(() => {
    if (columns.length === 0) return undefined;
    if (selectedColumnName) {
      const found = columns.find((c) => c.columnName === selectedColumnName);
      if (found) return found;
    }
    return columns[0];
  }, [columns, selectedColumnName]);

  // Keep scope query strictly aligned with active selection!
  const scopedQueryParams = useMemo(() => {
    if (scope === 'datasource') return {};
    if (scope === 'table' && schemaName && objectName) return { schemaName, objectName };
    if (scope === 'column' && schemaName && objectName && activeColumn) {
      return { schemaName, objectName, columnName: activeColumn.columnName };
    }
    return schemaName && objectName ? { schemaName, objectName } : {};
  }, [scope, schemaName, objectName, activeColumn]);

  const scopedQuery = useQuery({
    queryKey: ['db-business-dictionary', dataSourceId, scopedQueryParams],
    queryFn: () => dbIntelligenceService.getScopedBusinessDictionary(dataSourceId, scopedQueryParams),
    enabled: Boolean(dataSourceId),
  });

  // ---- DataSource Dictionary Form ----
  const [dsName, setDsName] = useState('');
  const [dsDomain, setDsDomain] = useState('');
  const [dsDesc, setDsDesc] = useState('');
  const [dsAliases, setDsAliases] = useState('');
  const [dsRules, setDsRules] = useState('');
  const [dsSourcePath, setDsSourcePath] = useState('');
  const [dsStatus, setDsStatus] = useState('Approved');

  useEffect(() => {
    const d = scopedQuery.data?.dataSourceDictionary;
    if (!d) return;
    setDsName(d.businessName ?? '');
    setDsDomain(d.businessDomain ?? '');
    setDsDesc(d.descriptionVi ?? '');
    setDsAliases(joinList(d.aliases));
    setDsRules(d.businessRulesVi ?? '');
    setDsSourcePath(d.authorizedSourceCodePath ?? '');
    setDsStatus(d.approvalStatus || 'Draft');
  }, [scopedQuery.data?.dataSourceDictionary]);

  // ---- Table Dictionary Form ----
  const [tblName, setTblName] = useState('');
  const [tblDomain, setTblDomain] = useState('');
  const [tblDesc, setTblDesc] = useState('');
  const [tblAliases, setTblAliases] = useState('');
  const [tblClass, setTblClass] = useState('INTERNAL');
  const [tblStatus, setTblStatus] = useState('Approved');

  useEffect(() => {
    const s = objectDetail?.summary;
    if (!s) return;
    setTblName(s.businessName ?? '');
    setTblDomain(s.businessDomain ?? '');
    setTblDesc(s.descriptionVi ?? '');
    setTblAliases(joinList(s.aliases));
    setTblClass(s.dataClassification || 'INTERNAL');
    setTblStatus(s.approvalStatus || 'Draft');
  }, [objectDetail?.summary]);

  // ---- Column Dictionary Form ----
  const [colNameVi, setColNameVi] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [colAliases, setColAliases] = useState('');
  const [colUom, setColUom] = useState('');
  const [colClass, setColClass] = useState('INTERNAL');
  const [colStatus, setColStatus] = useState('Approved');

  useEffect(() => {
    if (!activeColumn) return;
    setColNameVi(activeColumn.businessName ?? '');
    setColDesc(activeColumn.descriptionVi ?? '');
    setColAliases(joinList(activeColumn.aliases));
    setColUom(activeColumn.unitOfMeasure ?? '');
    setColClass(activeColumn.dataClassification || 'INTERNAL');
    setColStatus(activeColumn.approvalStatus || 'Draft');
  }, [activeColumn]);

  // ---- Column Value Mapping Form ----
  const [editingMappingId, setEditingMappingId] = useState<string | undefined>(undefined);
  const [vmIsNull, setVmIsNull] = useState(false);
  const [vmRawValue, setVmRawValue] = useState('');
  const [vmKind, setVmKind] = useState('Status');
  const [vmLabelVi, setVmLabelVi] = useState('');
  const [vmDescVi, setVmDescVi] = useState('');
  const [vmSynonyms, setVmSynonyms] = useState('');
  const [vmIsDefaultFilter, setVmIsDefaultFilter] = useState(false);
  const [vmStatus, setVmStatus] = useState('Approved');

  const resetMappingForm = () => {
    setEditingMappingId(undefined);
    setVmIsNull(false);
    setVmRawValue('');
    setVmKind('Status');
    setVmLabelVi('');
    setVmDescVi('');
    setVmSynonyms('');
    setVmIsDefaultFilter(false);
    setVmStatus('Approved');
  };

  const startEditMapping = (m: ColumnValueMapping) => {
    setEditingMappingId(m.id);
    setVmIsNull(m.isNullValue);
    setVmRawValue(m.rawValue ?? '');
    setVmKind(m.valueKind || 'Status');
    setVmLabelVi(m.businessLabelVi);
    setVmDescVi(m.descriptionVi ?? '');
    setVmSynonyms(joinList(m.synonyms));
    setVmIsDefaultFilter(m.isDefaultFilter);
    setVmStatus(m.approvalStatus || 'Approved');
  };

  // ---- Scanner, Bulk Selection & Inline Edit-Before-Approve ----
  const [scanIncludeSourceCode, setScanIncludeSourceCode] = useState(false);
  const [scanSourcePathOverride, setScanSourcePathOverride] = useState('');
  const [selectedSuggestionIds, setSelectedSuggestionIds] = useState<string[]>([]);
  const [editingSugId, setEditingSugId] = useState<string | null>(null);
  const [editSugName, setEditSugName] = useState('');
  const [editSugDesc, setEditSugDesc] = useState('');

  useEffect(() => {
    setSelectedSuggestionIds([]);
  }, [dataSourceId, scope, schemaName, objectName, activeColumn?.columnName]);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['db-business-dictionary', dataSourceId] });
    qc.invalidateQueries({ queryKey: ['db-objects', dataSourceId] });
    if (objectDetail?.summary.id) {
      qc.invalidateQueries({ queryKey: ['db-object-detail', dataSourceId, objectDetail.summary.id] });
      qc.invalidateQueries({ queryKey: ['db-object-columns', dataSourceId, objectDetail.summary.id] });
    }
  };

  // ---- Mutations ----
  const saveDsMut = useMutation({
    mutationFn: () =>
      dbIntelligenceService.upsertDataSourceDictionary(dataSourceId, {
        businessName: dsName,
        businessDomain: dsDomain,
        descriptionVi: dsDesc,
        aliases: splitList(dsAliases),
        businessRulesVi: dsRules,
        authorizedSourceCodePath: dsSourcePath,
        approvalStatus: dsStatus,
      }),
    onSuccess: (res) => {
      invalidateAll();
      toast.success(`Đã lưu Từ điển nguồn ${res.dataSourceCode} (v${res.version} — ${res.approvalStatus})`);
    },
    onError: (e) => toast.error('Lưu Từ điển nguồn thất bại', e instanceof Error ? e.message : undefined),
  });

  const saveTblMut = useMutation({
    mutationFn: () =>
      dbIntelligenceService.updateObjectDictionary(dataSourceId, objectDetail!.summary.id, {
        businessName: tblName,
        businessDomain: tblDomain,
        descriptionVi: tblDesc,
        aliases: splitList(tblAliases),
        dataClassification: tblClass,
        approvalStatus: tblStatus,
      }),
    onSuccess: () => {
      invalidateAll();
      toast.success(`Đã lưu Từ điển bảng ${schemaName}.${objectName} (${tblStatus})`);
    },
    onError: (e) => toast.error('Lưu Từ điển bảng thất bại', e instanceof Error ? e.message : undefined),
  });

  const clearTblMut = useMutation({
    mutationFn: () => dbIntelligenceService.clearObjectDictionary(dataSourceId, objectDetail!.summary.id),
    onSuccess: () => {
      invalidateAll();
      toast.success(`Đã xóa định nghĩa từ điển của bảng ${schemaName}.${objectName}`);
    },
  });

  const saveColMut = useMutation({
    mutationFn: () =>
      dbIntelligenceService.updateColumnDictionary(dataSourceId, activeColumn!.id, {
        businessName: colNameVi,
        descriptionVi: colDesc,
        aliases: splitList(colAliases),
        unitOfMeasure: colUom,
        dataClassification: colClass,
        approvalStatus: colStatus,
      }),
    onSuccess: () => {
      invalidateAll();
      toast.success(`Đã lưu Từ điển cột ${activeColumn?.columnName} (${colStatus})`);
    },
    onError: (e) => toast.error('Lưu Từ điển cột thất bại', e instanceof Error ? e.message : undefined),
  });

  const clearColMut = useMutation({
    mutationFn: () => dbIntelligenceService.clearColumnDictionary(dataSourceId, activeColumn!.id),
    onSuccess: () => {
      invalidateAll();
      toast.success(`Đã xóa định nghĩa từ điển của cột ${activeColumn?.columnName}`);
    },
  });

  const saveVmMut = useMutation({
    mutationFn: () =>
      dbIntelligenceService.upsertColumnValueMapping(dataSourceId, {
        id: editingMappingId,
        schemaName: schemaName || 'dbo',
        objectName: objectName || '',
        columnName: activeColumn!.columnName,
        rawValue: vmIsNull ? null : vmRawValue,
        isNullValue: vmIsNull,
        valueKind: vmIsNull ? 'NullSemantic' : vmKind,
        businessLabelVi: vmLabelVi,
        descriptionVi: vmDescVi,
        synonyms: splitList(vmSynonyms),
        isDefaultFilter: vmIsDefaultFilter,
        approvalStatus: vmStatus,
      }),
    onSuccess: (res) => {
      invalidateAll();
      resetMappingForm();
      toast.success(
        `Đã lưu ánh xạ ${res.isNullValue ? 'NULL' : res.rawValue} = ${res.businessLabelVi} (${res.approvalStatus})`,
      );
    },
    onError: (e) => toast.error('Lưu ánh xạ giá trị thất bại', e instanceof Error ? e.message : undefined),
  });

  const deleteVmMut = useMutation({
    mutationFn: (id: string) => dbIntelligenceService.deleteColumnValueMapping(dataSourceId, id),
    onSuccess: () => {
      invalidateAll();
      toast.success('Đã xóa ánh xạ giá trị');
    },
  });

  const scanMut = useMutation({
    mutationFn: () =>
      dbIntelligenceService.scanDictionarySuggestions(dataSourceId, {
        includeExtendedProperties: true,
        includeCheckConstraints: true,
        includeForeignKeysAndLookups: true,
        includeLocalHeuristics: true,
        includeSourceCode: scanIncludeSourceCode,
        sourceCodePath: scanSourcePathOverride.trim() || dsSourcePath.trim() || undefined,
        scopeSchemaName: scope === 'datasource' ? undefined : schemaName,
        scopeObjectName: scope === 'datasource' ? undefined : objectName,
      }),
    onSuccess: (res) => {
      invalidateAll();
      toast.success(
        `Quét gợi ý hoàn tất (${res.totalCreatedOrUpdated} gợi ý Pending — 0 VNĐ OpenAI)`,
        `ExtProp: ${res.extendedPropertyCount} • CHECK: ${res.checkConstraintCount} • FK: ${res.foreignKeyLookupCount} • SourceCode: ${res.sourceCodeCount} • Heuristic: ${res.heuristicCount}`,
      );
      if (res.warnings.length > 0) {
        toast.warning('Cảnh báo khi quét', res.warnings[0]);
      }
    },
    onError: (e) => toast.error('Quét gợi ý thất bại', e instanceof Error ? e.message : undefined),
  });

  const reviewSugMut = useMutation({
    mutationFn: (args: { id: string; decision: 'Approve' | 'Reject'; overrideBusinessName?: string; overrideDescriptionVi?: string }) =>
      dbIntelligenceService.reviewDictionarySuggestion(dataSourceId, args.id, {
        decision: args.decision,
        overrideBusinessName: args.overrideBusinessName,
        overrideDescriptionVi: args.overrideDescriptionVi,
      }),
    onSuccess: () => {
      setEditingSugId(null);
      invalidateAll();
      toast.success('Đã cập nhật trạng thái gợi ý');
    },
    onError: (e) => toast.error('Xử lý gợi ý thất bại', e instanceof Error ? e.message : undefined),
  });

  const deleteSugMut = useMutation({
    mutationFn: (id: string) => dbIntelligenceService.deleteDictionarySuggestion(dataSourceId, id),
    onSuccess: () => {
      invalidateAll();
      toast.success('Đã xóa gợi ý');
    },
  });

  const bulkReviewMut = useMutation({
    mutationFn: (decision: 'Approve' | 'Reject') =>
      dbIntelligenceService.bulkReviewDictionarySuggestions(dataSourceId, {
        suggestionIds: selectedSuggestionIds,
        decision,
      }),
    onSuccess: (res) => {
      invalidateAll();
      setSelectedSuggestionIds([]);
      toast.success(
        `Xử lý hàng loạt xong: ${res.approvedCount} phê duyệt, ${res.rejectedCount} từ chối (${res.skippedCount} bỏ qua)`,
      );
    },
    onError: (e) => toast.error('Phê duyệt hàng loạt thất bại', e instanceof Error ? e.message : undefined),
  });

  const suggestions = scopedQuery.data?.suggestions ?? [];
  const pendingSuggestions = suggestions.filter((s) => s.reviewStatus === 'Pending');
  const valueMappings = scopedQuery.data?.valueMappings ?? [];
  const versions = scopedQuery.data?.recentVersions ?? [];

  const toggleSelectAllPending = () => {
    if (selectedSuggestionIds.length === pendingSuggestions.length && pendingSuggestions.length > 0) {
      setSelectedSuggestionIds([]);
    } else {
      setSelectedSuggestionIds(pendingSuggestions.map((s) => s.id));
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Scope Breadcrumb & Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/70 p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScope('datasource')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
              scope === 'datasource' ? 'bg-primary text-white' : 'bg-surface-muted/70 text-content-secondary hover:text-content-primary'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            1. Nguồn: {dataSourceCode}
          </button>
          <button
            type="button"
            disabled={!objectDetail}
            onClick={() => setScope('table')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors disabled:opacity-40 ${
              scope === 'table' ? 'bg-primary text-white' : 'bg-surface-muted/70 text-content-secondary hover:text-content-primary'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            2. Bảng: {objectDetail ? `${schemaName}.${objectName}` : 'Chưa chọn'}
          </button>
          <button
            type="button"
            disabled={!activeColumn}
            onClick={() => setScope('column')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors disabled:opacity-40 ${
              scope === 'column' ? 'bg-primary text-white' : 'bg-surface-muted/70 text-content-secondary hover:text-content-primary'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            3. Cột & Ánh xạ giá trị: {activeColumn ? activeColumn.columnName : 'Chưa chọn'}
          </button>
          <button
            type="button"
            onClick={() => setScope('discovery')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
              scope === 'discovery' ? 'bg-primary text-white' : 'bg-surface-muted/70 text-content-secondary hover:text-content-primary'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            4. Khám phá tự động (P42A)
          </button>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowVersions((v) => !v)}
          leftIcon={<History className="h-3.5 w-3.5" />}
        >
          Lịch sử ({versions.length})
        </Button>
      </div>

      {/* SCOPE 4: AUTONOMOUS KNOWLEDGE DISCOVERY (P42A) */}
      {scope === 'discovery' && (
        <AutonomousKnowledgeDiscoverySection
          dataSourceId={dataSourceId}
          dataSourceCode={dataSourceCode}
          selectedSchemaName={schemaName}
          selectedObjectName={objectName}
        />
      )}

      {/* SCOPE 1: DATASOURCE DICTIONARY */}
      {scope === 'datasource' && (
        <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-content-primary">
              Từ điển cấp Nguồn dữ liệu — {dataSourceCode}
            </div>
            <Badge variant={dsStatus === 'Approved' ? 'success' : 'outline'}>
              {dsStatus} • v{scopedQuery.data?.dataSourceDictionary.version ?? 0}
            </Badge>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Tên nghiệp vụ tiếng Việt" value={dsName} onChange={(e) => setDsName(e.target.value)} placeholder="VD: Hệ thống Quản lý Sản xuất V-Production" />
            <Input label="Phân hệ nghiệp vụ" value={dsDomain} onChange={(e) => setDsDomain(e.target.value)} placeholder="VD: Sản xuất, Kinh doanh, Kho..." />
            <Input label="Từ đồng nghĩa (ngăn cách dấu phẩy)" value={dsAliases} onChange={(e) => setDsAliases(e.target.value)} placeholder="VD: V-Production, Eman, QLSX" />
            <Select
              label="Trạng thái phê duyệt (AI chỉ dùng bản Approved)"
              value={dsStatus}
              onChange={setDsStatus}
              options={[
                { value: 'Draft', label: 'Draft (Chưa cung cấp cho AI)' },
                { value: 'Approved', label: 'Approved (Cung cấp chính thức cho AI)' },
              ]}
            />
            <div className="sm:col-span-2">
              <Input label="Mô tả tổng quan nghiệp vụ" value={dsDesc} onChange={(e) => setDsDesc(e.target.value)} placeholder="Mô tả mục đích hệ thống và phạm vi dữ liệu..." />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Quy ước nghiệp vụ chung (AI đọc khi lập kế hoạch SQL)"
                value={dsRules}
                onChange={(e) => setDsRules(e.target.value)}
                placeholder="VD: Mặc định lọc trangthai = 1 (Hoạt động) trừ khi người dùng hỏi cả hàng ngừng hoạt động."
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Thư mục Source Code được phép khảo sát Enum/Const (chỉ đọc cục bộ, tùy chọn)"
                value={dsSourcePath}
                onChange={(e) => setDsSourcePath(e.target.value)}
                placeholder="VD: D:\40. PHAN MEM VINH GIA\v-product\BE PRODUCT hoặc D:\40. PHAN MEM VINH GIA\V-Sale\MasterDataService.Api"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => saveDsMut.mutate()} isLoading={saveDsMut.isPending}>
              Lưu Từ điển Nguồn
            </Button>
          </div>
        </div>
      )}

      {/* SCOPE 2: TABLE DICTIONARY */}
      {scope === 'table' && objectDetail && (
        <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-content-primary">
              Từ điển Bảng đang chọn: <code className="font-mono text-primary">{schemaName}.{objectName}</code>
            </div>
            <Badge variant={tblStatus === 'Approved' ? 'success' : 'outline'}>{tblStatus}</Badge>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Tên nghiệp vụ tiếng Việt" value={tblName} onChange={(e) => setTblName(e.target.value)} placeholder="VD: Danh mục sản phẩm" />
            <Input label="Phân hệ nghiệp vụ" value={tblDomain} onChange={(e) => setTblDomain(e.target.value)} placeholder="VD: Sản xuất, Kinh doanh..." />
            <Input label="Từ đồng nghĩa (ngăn cách dấu phẩy)" value={tblAliases} onChange={(e) => setTblAliases(e.target.value)} placeholder="VD: Sản phẩm, Mã hàng, SKU" />
            <Select
              label="Phân loại dữ liệu"
              value={tblClass}
              onChange={setTblClass}
              options={[
                { value: 'PUBLIC', label: 'PUBLIC' },
                { value: 'INTERNAL', label: 'INTERNAL' },
                { value: 'CONFIDENTIAL', label: 'CONFIDENTIAL' },
                { value: 'RESTRICTED', label: 'RESTRICTED' },
              ]}
            />
            <div className="sm:col-span-2">
              <Input label="Mô tả nghiệp vụ" value={tblDesc} onChange={(e) => setTblDesc(e.target.value)} placeholder="Giải thích bảng dùng để lưu gì, 1 dòng tương ứng đối tượng gì..." />
            </div>
            <Select
              label="Trạng thái phê duyệt (AI chỉ dùng bản Approved)"
              value={tblStatus}
              onChange={setTblStatus}
              options={[
                { value: 'Draft', label: 'Draft (Chưa cung cấp cho AI)' },
                { value: 'Approved', label: 'Approved (Cung cấp chính thức cho AI)' },
              ]}
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            <Button size="sm" onClick={() => saveTblMut.mutate()} isLoading={saveTblMut.isPending}>
              Lưu Từ điển Bảng
            </Button>
            <Button size="sm" variant="outline" onClick={() => clearTblMut.mutate()} isLoading={clearTblMut.isPending} leftIcon={<Trash2 className="h-3.5 w-3.5" />}>
              Xóa định nghĩa bảng
            </Button>
          </div>
        </div>
      )}

      {/* SCOPE 3: COLUMN DICTIONARY + COLUMN VALUE MAPPINGS */}
      {scope === 'column' && objectDetail && activeColumn && (
        <div className="space-y-4">
          {/* Column Picker */}
          <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="w-72">
                <Select
                  label={`Chọn cột của bảng ${schemaName}.${objectName}`}
                  value={activeColumn.columnName}
                  onChange={(v) => {
                    onSelectColumnName(v);
                    resetMappingForm();
                  }}
                  options={columns.map((c) => ({
                    value: c.columnName,
                    label: `${c.columnName} (${c.sqlDataType})${c.businessName ? ` — ${c.businessName}` : ''}`,
                  }))}
                />
              </div>
              <Badge variant={colStatus === 'Approved' ? 'success' : 'outline'}>
                {colStatus} • {activeColumn.sqlDataType}
                {activeColumn.isNullable ? ' NULL' : ' NOT NULL'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="Tên nghiệp vụ tiếng Việt" value={colNameVi} onChange={(e) => setColNameVi(e.target.value)} placeholder="VD: Trạng thái sản phẩm" />
              <Input label="Đơn vị tính (nếu có)" value={colUom} onChange={(e) => setColUom(e.target.value)} placeholder="VD: VNĐ, Cái, Bộ, Kg..." />
              <Input label="Từ đồng nghĩa (ngăn cách dấu phẩy)" value={colAliases} onChange={(e) => setColAliases(e.target.value)} placeholder="VD: Tình trạng, Active/Inactive" />
              <Select
                label="Phân loại dữ liệu"
                value={colClass}
                onChange={setColClass}
                options={[
                  { value: 'PUBLIC', label: 'PUBLIC' },
                  { value: 'INTERNAL', label: 'INTERNAL' },
                  { value: 'CONFIDENTIAL', label: 'CONFIDENTIAL' },
                  { value: 'RESTRICTED', label: 'RESTRICTED' },
                ]}
              />
              <div className="sm:col-span-2">
                <Input label="Mô tả ý nghĩa cột" value={colDesc} onChange={(e) => setColDesc(e.target.value)} placeholder="Mô tả chi tiết ý nghĩa và quy tắc sử dụng cột này khi truy vấn..." />
              </div>
              <Select
                label="Trạng thái phê duyệt (AI chỉ dùng bản Approved)"
                value={colStatus}
                onChange={setColStatus}
                options={[
                  { value: 'Draft', label: 'Draft (Chưa cung cấp cho AI)' },
                  { value: 'Approved', label: 'Approved (Cung cấp chính thức cho AI)' },
                ]}
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <Button size="sm" onClick={() => saveColMut.mutate()} isLoading={saveColMut.isPending}>
                Lưu Từ điển Cột
              </Button>
              <Button size="sm" variant="outline" onClick={() => clearColMut.mutate()} isLoading={clearColMut.isPending} leftIcon={<Trash2 className="h-3.5 w-3.5" />}>
                Xóa định nghĩa cột
              </Button>
            </div>
          </div>

          {/* Column Value Mappings (Status / Enum / Boolean / Classification / NULL) */}
          <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-content-primary">
                Ánh xạ giá trị cột <code className="font-mono text-primary">{activeColumn.columnName}</code> ({valueMappings.length})
              </div>
              <span className="text-[11px] text-content-secondary">
                Hỗ trợ Trạng thái, Enum, Boolean, Mã phân loại & giá trị NULL
              </span>
            </div>

            {valueMappings.length > 0 && (
              <div className="overflow-auto rounded-lg border border-border bg-surface">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-muted text-content-secondary">
                    <tr>
                      <th className="px-2.5 py-1.5">Giá trị gốc</th>
                      <th className="px-2.5 py-1.5">Loại</th>
                      <th className="px-2.5 py-1.5">Ý nghĩa tiếng Việt</th>
                      <th className="px-2.5 py-1.5">Từ đồng nghĩa</th>
                      <th className="px-2.5 py-1.5">Trạng thái</th>
                      <th className="px-2.5 py-1.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {valueMappings.map((m) => (
                      <tr key={m.id} className="hover:bg-surface-muted/30">
                        <td className="px-2.5 py-1.5 font-mono font-semibold">
                          {m.isNullValue ? <Badge variant="warning">NULL</Badge> : m.rawValue}
                        </td>
                        <td className="px-2.5 py-1.5"><Badge variant="outline">{m.valueKind}</Badge></td>
                        <td className="px-2.5 py-1.5">
                          <div className="font-medium text-content-primary">
                            {m.businessLabelVi}
                            {m.isDefaultFilter && <Badge variant="primary" className="ml-1.5">Mặc định lọc</Badge>}
                          </div>
                          {m.descriptionVi && <div className="text-[11px] text-content-secondary">{m.descriptionVi}</div>}
                        </td>
                        <td className="px-2.5 py-1.5 text-content-secondary">{joinList(m.synonyms) || '—'}</td>
                        <td className="px-2.5 py-1.5">
                          <Badge variant={m.approvalStatus === 'Approved' ? 'success' : m.approvalStatus === 'Rejected' ? 'danger' : 'outline'}>
                            {m.approvalStatus}
                          </Badge>
                        </td>
                        <td className="px-2.5 py-1.5 text-right space-x-1">
                          <Button size="sm" variant="outline" onClick={() => startEditMapping(m)}>Sửa</Button>
                          <Button size="sm" variant="outline" onClick={() => deleteVmMut.mutate(m.id)}>
                            <Trash2 className="h-3 w-3 text-danger" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Add / Edit Value Mapping Form */}
            <div className="rounded-lg border border-dashed border-border bg-surface/60 p-3 space-y-2.5">
              <div className="flex items-center justify-between font-medium text-content-primary">
                <span>{editingMappingId ? 'Chỉnh sửa ánh xạ giá trị' : 'Thêm ánh xạ giá trị mới'}</span>
                {editingMappingId && (
                  <Button size="sm" variant="outline" onClick={resetMappingForm}>Hủy sửa</Button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <Input
                    label="Giá trị gốc trong DB"
                    value={vmIsNull ? 'NULL' : vmRawValue}
                    disabled={vmIsNull}
                    onChange={(e) => setVmRawValue(e.target.value)}
                    placeholder="VD: 1, 2, true, ACTIVE"
                  />
                  <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-content-secondary cursor-pointer">
                    <input type="checkbox" checked={vmIsNull} onChange={(e) => setVmIsNull(e.target.checked)} />
                    Ánh xạ cho giá trị NULL
                  </label>
                </div>
                <Select
                  label="Loại giá trị"
                  value={vmIsNull ? 'NullSemantic' : vmKind}
                  onChange={setVmKind}
                  options={[
                    { value: 'Status', label: 'Trạng thái (Status)' },
                    { value: 'Enum', label: 'Enum' },
                    { value: 'Boolean', label: 'Boolean (0/1)' },
                    { value: 'Classification', label: 'Mã phân loại' },
                    { value: 'SpecialCode', label: 'Mã đặc biệt' },
                    { value: 'NullSemantic', label: 'Ý nghĩa NULL' },
                  ]}
                />
                <Input
                  label="Ý nghĩa tiếng Việt *"
                  value={vmLabelVi}
                  onChange={(e) => setVmLabelVi(e.target.value)}
                  placeholder="VD: Hoạt động / Ngừng hoạt động"
                />
                <Input
                  label="Từ đồng nghĩa (dấu phẩy)"
                  value={vmSynonyms}
                  onChange={(e) => setVmSynonyms(e.target.value)}
                  placeholder="VD: Đang dùng, Active"
                />
                <Input
                  label="Mô tả chi tiết (tùy chọn)"
                  value={vmDescVi}
                  onChange={(e) => setVmDescVi(e.target.value)}
                  placeholder="Giải thích thêm cho AI..."
                />
                <Select
                  label="Trạng thái phê duyệt"
                  value={vmStatus}
                  onChange={setVmStatus}
                  options={[
                    { value: 'Approved', label: 'Approved (AI sử dụng ngay)' },
                    { value: 'Pending', label: 'Pending (Chờ duyệt)' },
                  ]}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-content-secondary cursor-pointer">
                  <input type="checkbox" checked={vmIsDefaultFilter} onChange={(e) => setVmIsDefaultFilter(e.target.checked)} />
                  Gợi ý lọc mặc định (vd: ưu tiên lọc bản ghi đang hoạt động)
                </label>
                <Button
                  size="sm"
                  onClick={() => saveVmMut.mutate()}
                  disabled={!vmLabelVi.trim() || (!vmIsNull && !vmRawValue.trim())}
                  isLoading={saveVmMut.isPending}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  {editingMappingId ? 'Cập nhật ánh xạ' : 'Thêm ánh xạ giá trị'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SCOPED SUGGESTIONS & MULTI-SOURCE SCANNER */}
      <div className="rounded-lg border border-border bg-background/50 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-content-primary">
            <Sparkles className="h-4 w-4 text-primary" />
            Gợi ý theo đúng phạm vi đang chọn ({suggestions.length} tổng • {pendingSuggestions.length} chờ duyệt)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1 text-[11px] text-content-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={scanIncludeSourceCode}
                onChange={(e) => setScanIncludeSourceCode(e.target.checked)}
              />
              <Code2 className="h-3.5 w-3.5 text-primary" />
              Quét thêm Source Code (Enum/Const)
            </label>
            <Button
              size="sm"
              variant="outline"
              onClick={() => scanMut.mutate()}
              isLoading={scanMut.isPending}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Quét gợi ý tự động (0 VNĐ)
            </Button>
          </div>
        </div>

        {scanIncludeSourceCode && (
          <Input
            label="Đường dẫn Source Code cần quét (mặc định dùng đường dẫn ở Từ điển Nguồn)"
            value={scanSourcePathOverride}
            onChange={(e) => setScanSourcePathOverride(e.target.value)}
            placeholder={dsSourcePath || 'VD: D:\\40. PHAN MEM VINH GIA\\v-product\\BE PRODUCT'}
          />
        )}

        {/* Bulk Action Bar */}
        {pendingSuggestions.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-2">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-content-primary">
              <input
                type="checkbox"
                checked={selectedSuggestionIds.length === pendingSuggestions.length && pendingSuggestions.length > 0}
                onChange={toggleSelectAllPending}
              />
              Chọn tất cả gợi ý đang chờ ({pendingSuggestions.length})
            </label>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                disabled={selectedSuggestionIds.length === 0}
                isLoading={bulkReviewMut.isPending}
                onClick={() => bulkReviewMut.mutate('Approve')}
                leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
              >
                Phê duyệt hàng loạt ({selectedSuggestionIds.length})
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={selectedSuggestionIds.length === 0}
                isLoading={bulkReviewMut.isPending}
                onClick={() => bulkReviewMut.mutate('Reject')}
              >
                Từ chối hàng loạt
              </Button>
            </div>
          </div>
        )}

        {suggestions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-center text-content-secondary">
            Chưa có gợi ý nào trong phạm vi đang chọn. Nhấn <strong>Quét gợi ý tự động</strong> để phân tích Extended Properties, CHECK Constraints, Foreign Keys và Source Code (mọi gợi ý đều ở trạng thái Pending chờ xác nhận).
          </div>
        ) : (
          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {suggestions.map((s) => {
              const isPending = s.reviewStatus === 'Pending';
              const checked = selectedSuggestionIds.includes(s.id);
              return (
                <div key={s.id} className="rounded-lg border border-border bg-surface p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    {isPending && (
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedSuggestionIds((prev) => [...prev, s.id]);
                          else setSelectedSuggestionIds((prev) => prev.filter((id) => id !== s.id));
                        }}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">{s.scopeType}</Badge>
                        <code className="font-mono font-semibold text-content-primary">{s.targetKey}</code>
                        <span>→</span>
                        <span className="font-semibold text-primary">{s.suggestedBusinessName}</span>
                      </div>
                      {s.suggestedDescriptionVi && (
                        <div className="mt-0.5 text-content-secondary">{s.suggestedDescriptionVi}</div>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-content-secondary">
                        <Badge variant="outline">{s.origin}</Badge>
                        <Badge variant={s.confidenceLevel === 'High' ? 'primary' : 'outline'}>
                          {s.confidenceLevel}
                        </Badge>
                        <span className="italic">{s.evidence}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Badge variant={s.reviewStatus === 'Approved' ? 'success' : s.reviewStatus === 'Rejected' ? 'danger' : 'outline'}>
                      {s.reviewStatus}
                    </Badge>
                    {isPending && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          title="Chỉnh sửa trực tiếp trước khi duyệt"
                          onClick={() => {
                            setEditingSugId(s.id);
                            setEditSugName(s.suggestedBusinessName ?? '');
                            setEditSugDesc(s.suggestedDescriptionVi ?? '');
                          }}
                        >
                          Sửa
                        </Button>
                        <Button size="sm" variant="outline" title="Phê duyệt" onClick={() => reviewSugMut.mutate({ id: s.id, decision: 'Approve' })}>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        </Button>
                        <Button size="sm" variant="outline" title="Từ chối" onClick={() => reviewSugMut.mutate({ id: s.id, decision: 'Reject' })}>
                          <X className="h-3.5 w-3.5 text-danger" />
                        </Button>
                      </>
                    )}
                    <Button size="sm" variant="outline" title="Xóa gợi ý" onClick={() => deleteSugMut.mutate(s.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-content-secondary" />
                    </Button>
                  </div>
                </div>
                {editingSugId === s.id && (
                  <div className="mt-1.5 rounded-md border border-primary/40 bg-primary/5 p-2.5 space-y-2">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input label="Chỉnh sửa tên / nhãn tiếng Việt" value={editSugName} onChange={(e) => setEditSugName(e.target.value)} />
                      <Input label="Chỉnh sửa mô tả nghiệp vụ" value={editSugDesc} onChange={(e) => setEditSugDesc(e.target.value)} />
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => setEditingSugId(null)}>Hủy</Button>
                      <Button
                        size="sm"
                        isLoading={reviewSugMut.isPending}
                        onClick={() =>
                          reviewSugMut.mutate({
                            id: s.id,
                            decision: 'Approve',
                            overrideBusinessName: editSugName,
                            overrideDescriptionVi: editSugDesc,
                          })
                        }
                      >
                        Lưu & Phê duyệt
                      </Button>
                    </div>
                  </div>
                )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* VERSION HISTORY & AUDIT TRAIL */}
      {showVersions && (
        <div className="rounded-lg border border-border bg-background/50 p-3 space-y-2">
          <div className="font-semibold text-content-primary">Lịch sử thay đổi & Phiên bản Từ điển ({versions.length})</div>
          {versions.length === 0 ? (
            <div className="text-content-secondary">Chưa có lịch sử chỉnh sửa trong phạm vi này.</div>
          ) : (
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {versions.map((v, i) => (
                <div key={`${v.version}-${i}`} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border/60 bg-surface px-2.5 py-1.5">
                  <div>
                    <Badge variant="outline" className="mr-1.5">v{v.version}</Badge>
                    <Badge variant="primary" className="mr-1.5">{v.action}</Badge>
                    <span className="text-content-primary">{v.summaryVi}</span>
                  </div>
                  <div className="text-[11px] text-content-secondary">
                    {v.changedBy} • {formatDateTime(v.changedAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
