import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Database,
  Download,
  Eye,
  GitBranch,
  Key,
  Layers,
  RefreshCw,
  Search,
  Table2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Badge, Button, Input, Select } from '@/components/ui';
import { EmptyState } from '@/components/common';
import { BusinessDataDictionaryPanel } from './BusinessDataDictionaryPanel';
import {
  dbIntelligenceService,
  type DbDataSourceSummary,
  type DbRelationship,
  type DbSchemaDriftComparison,
  type MetadataImportPreviewResult,
} from '@/services/dbIntelligenceService';
import { toast } from '@/stores/toastStore';
import { formatDateTime } from '@/utils/format';

interface DataExplorerTabProps {
  sources: DbDataSourceSummary[];
  initialSourceId?: string;
}

type DetailTab = 'overview' | 'columns' | 'keys' | 'diagram' | 'dictionary' | 'drift';

export const DataExplorerTab: React.FC<DataExplorerTabProps> = ({ sources, initialSourceId }) => {
  const qc = useQueryClient();
  const [selectedSourceId, setSelectedSourceId] = useState(initialSourceId || sources[0]?.id || '');
  const [objSearch, setObjSearch] = useState('');
  const [colSearch, setColSearch] = useState('');
  const [selectedObjectId, setSelectedObjectId] = useState<string>('');
  const [selectedColumnName, setSelectedColumnName] = useState<string>('');
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [zoom, setZoom] = useState(1);

  // Drift compare state
  const [fromSnapId, setFromSnapId] = useState('');
  const [toSnapId, setToSnapId] = useState('');
  const [driftResult, setDriftResult] = useState<DbSchemaDriftComparison | null>(null);

  // Import state
  const [importFormat, setImportFormat] = useState<'Json' | 'CsvExcel' | 'OfflineDdl'>('CsvExcel');
  const [importContent, setImportContent] = useState('');
  const [importPreview, setImportPreview] = useState<MetadataImportPreviewResult | null>(null);

  const activeSourceId = selectedSourceId || sources[0]?.id || '';

  const snapshotsQuery = useQuery({
    queryKey: ['db-snapshots', activeSourceId],
    queryFn: () => dbIntelligenceService.getSnapshots(activeSourceId),
    enabled: Boolean(activeSourceId),
  });

  const objectsQuery = useQuery({
    queryKey: ['db-objects', activeSourceId, objSearch],
    queryFn: () =>
      dbIntelligenceService.getSchemaObjects(activeSourceId, {
        search: objSearch,
        page: 1,
        pageSize: 100,
      }),
    enabled: Boolean(activeSourceId),
  });

  const activeObjectId = selectedObjectId || objectsQuery.data?.items?.[0]?.id || '';

  const objectDetailQuery = useQuery({
    queryKey: ['db-object-detail', activeSourceId, activeObjectId],
    queryFn: () => dbIntelligenceService.getObjectDetail(activeSourceId, activeObjectId),
    enabled: Boolean(activeSourceId && activeObjectId),
  });

  const columnsQuery = useQuery({
    queryKey: ['db-object-columns', activeSourceId, activeObjectId, colSearch],
    queryFn: () =>
      dbIntelligenceService.getObjectColumns(activeSourceId, activeObjectId, {
        search: colSearch,
        page: 1,
        pageSize: 100,
      }),
    enabled: Boolean(activeSourceId && activeObjectId),
  });

  const relsQuery = useQuery({
    queryKey: ['db-relationships', activeSourceId, activeObjectId],
    queryFn: () => dbIntelligenceService.getRelationships(activeSourceId, { objectId: activeObjectId || undefined }),
    enabled: Boolean(activeSourceId),
  });

  const discoverMutation = useMutation({
    mutationFn: () => dbIntelligenceService.discoverSchema(activeSourceId),
    onSuccess: (snap) => {
      qc.invalidateQueries({ queryKey: ['db-snapshots', activeSourceId] });
      qc.invalidateQueries({ queryKey: ['db-objects', activeSourceId] });
      qc.invalidateQueries({ queryKey: ['db-business-dictionary', activeSourceId] });
      qc.invalidateQueries({ queryKey: ['db-intelligence-sources'] });
      toast.success(
        snap.reusedUnchangedSnapshot ? 'Schema không thay đổi' : `Đã khám phá Schema v${snap.schemaVersion}`,
        `Phát hiện ${snap.tableCount} bảng, ${snap.viewCount} view, ${snap.columnCount} cột và ${snap.relationshipCount} quan hệ FK (0 VNĐ OpenAI).`,
      );
    },
    onError: (err) => toast.error('Khám phá Schema thất bại', err instanceof Error ? err.message : undefined),
  });

  const compareMutation = useMutation({
    mutationFn: () => dbIntelligenceService.compareSnapshots(activeSourceId, fromSnapId, toSnapId),
    onSuccess: (res) => setDriftResult(res),
    onError: (err) => toast.error('So sánh Snapshot thất bại', err instanceof Error ? err.message : undefined),
  });

  const previewImportMutation = useMutation({
    mutationFn: () =>
      dbIntelligenceService.previewMetadataImport(activeSourceId, {
        format: importFormat,
        content: importContent,
      }),
    onSuccess: (res) => setImportPreview(res),
    onError: (err) => toast.error('Xem trước Import thất bại', err instanceof Error ? err.message : undefined),
  });

  const confirmImportMutation = useMutation({
    mutationFn: () =>
      dbIntelligenceService.confirmMetadataImport(activeSourceId, {
        format: importFormat,
        content: importContent,
        previewId: importPreview?.previewId ?? undefined,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['db-objects', activeSourceId] });
      qc.invalidateQueries({ queryKey: ['db-snapshots', activeSourceId] });
      setImportPreview(null);
      toast.success('Đã import Data Dictionary (Draft)', `Cập nhật ${res.appliedObjectsCount} bảng, ${res.appliedColumnsCount} cột.`);
    },
    onError: (err) => toast.error('Import thất bại', err instanceof Error ? err.message : undefined),
  });

  const objects = objectsQuery.data?.items ?? [];
  const snapshots = snapshotsQuery.data ?? [];
  const latestSnap = snapshots[0];

  // Build simple deterministic SVG diagram nodes & edges for selected object's neighborhood
  const diagramData = useMemo(() => {
    const rels: DbRelationship[] = relsQuery.data ?? [];
    const nodeMap = new Map<string, { id: string; label: string; isCenter: boolean }>();
    const center = objectDetailQuery.data?.summary;
    if (center) {
      nodeMap.set(center.id, { id: center.id, label: `${center.schemaName}.${center.objectName}`, isCenter: true });
    }
    for (const r of rels) {
      if (!nodeMap.has(r.sourceObjectId))
        nodeMap.set(r.sourceObjectId, { id: r.sourceObjectId, label: `${r.sourceSchemaName}.${r.sourceObjectName}`, isCenter: r.sourceObjectId === center?.id });
      if (!nodeMap.has(r.targetObjectId))
        nodeMap.set(r.targetObjectId, { id: r.targetObjectId, label: `${r.targetSchemaName}.${r.targetObjectName}`, isCenter: r.targetObjectId === center?.id });
    }
    const nodes = Array.from(nodeMap.values()).map((n, idx, arr) => {
      if (n.isCenter) return { ...n, x: 320, y: 150 };
      const angle = (idx / Math.max(1, arr.length - 1)) * Math.PI * 2;
      return { ...n, x: 320 + Math.cos(angle) * 210, y: 150 + Math.sin(angle) * 105 };
    });
    const pos = new Map(nodes.map((n) => [n.id, n]));
    return { nodes, pos, rels };
  }, [relsQuery.data, objectDetailQuery.data]);

  if (sources.length === 0) {
    return (
      <EmptyState
        icon={<Database className="h-10 w-10 text-primary" />}
        title="Chưa có nguồn dữ liệu SQL để khám phá"
        description="Vui lòng thêm nguồn dữ liệu SQL ở tab 'Nguồn dữ liệu SQL' trước khi sử dụng Data Explorer."
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-72">
            <Select
              label="Nguồn dữ liệu SQL"
              value={activeSourceId}
              onChange={(v) => {
                setSelectedSourceId(v);
                setSelectedObjectId('');
                setSelectedColumnName('');
                setDriftResult(null);
              }}
              options={sources.map((s) => ({
                value: s.id,
                label: `${s.dataSourceCode} — ${s.databaseName}`,
              }))}
            />
          </div>
          {latestSnap && (
            <div className="flex flex-wrap items-center gap-2 pb-1 text-xs">
              <Badge variant="primary">Snapshot v{latestSnap.schemaVersion}</Badge>
              <Badge variant="outline">{latestSnap.tableCount} Bảng • {latestSnap.viewCount} View</Badge>
              <Badge variant="outline">{latestSnap.columnCount} Cột • {latestSnap.relationshipCount} FK</Badge>
              {latestSnap.hasBreakingDrift && <Badge variant="danger">Có Breaking Drift</Badge>}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => discoverMutation.mutate()}
            isLoading={discoverMutation.isPending}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            {latestSnap ? 'Đồng bộ lại Schema' : 'Khám phá Schema'}
          </Button>
        </div>
      </div>

      {/* Main 2-column Explorer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Navigation Tree */}
        <div className="rounded-xl border border-border bg-surface p-3 lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-content-secondary" />
            <input
              type="text"
              value={objSearch}
              onChange={(e) => setObjSearch(e.target.value)}
              placeholder="Tìm bảng, view hoặc cột..."
              className="w-full rounded-lg border border-border bg-background py-2 pl-8 pr-3 text-xs text-content-primary focus:border-primary focus:outline-none"
            />
          </div>
          <div className="max-h-[540px] space-y-1 overflow-y-auto pr-1">
            {objects.length === 0 ? (
              <div className="p-6 text-center text-xs text-content-secondary">
                Chưa có metadata. Nhấn <strong>Khám phá Schema</strong> để đọc cấu trúc từ SQL Server (Metadata-only, 0 VNĐ).
              </div>
            ) : (
              objects.map((o) => {
                const active = o.id === activeObjectId;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setSelectedObjectId(o.id);
                      setSelectedColumnName('');
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      active ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-surface-muted/50 text-content-primary'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {o.objectType === 'View' ? (
                        <Eye className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <Table2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                      )}
                      <div className="truncate">
                        <span className="text-content-secondary">{o.schemaName}.</span>
                        {o.objectName}
                        {o.businessName && (
                          <div className="truncate text-[10px] font-normal text-content-secondary">{o.businessName}</div>
                        )}
                      </div>
                    </div>
                    <Badge variant="outline">{o.columnCount}c</Badge>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail Workspace */}
        <div className="rounded-xl border border-border bg-surface p-4 lg:col-span-8 space-y-4">
          {/* Sub-tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-border pb-2 text-xs">
            {(
              [
                ['overview', 'Tổng quan'],
                ['columns', 'Danh sách cột'],
                ['keys', 'Khóa PK/FK'],
                ['diagram', 'Sơ đồ quan hệ'],
                ['dictionary', 'Từ điển & Gợi ý'],
                ['drift', 'Snapshots, Drift & Import'],
              ] as [DetailTab, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setDetailTab(k)}
                className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                  detailTab === k
                    ? 'bg-primary text-white'
                    : 'bg-surface-muted/60 text-content-secondary hover:text-content-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {detailTab === 'overview' && objectDetailQuery.data && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-background/50 p-3 sm:grid-cols-3">
                <div><span className="text-content-secondary">Object:</span> <strong>{objectDetailQuery.data.summary.schemaName}.{objectDetailQuery.data.summary.objectName}</strong></div>
                <div><span className="text-content-secondary">Loại:</span> <Badge variant="primary">{objectDetailQuery.data.summary.objectType}</Badge></div>
                <div><span className="text-content-secondary">Nguồn:</span> <Badge variant="outline">{objectDetailQuery.data.summary.originType}</Badge></div>
                <div><span className="text-content-secondary">Phân loại:</span> <strong>{objectDetailQuery.data.summary.dataClassification}</strong></div>
                <div><span className="text-content-secondary">Trạng thái:</span> <Badge variant="outline">{objectDetailQuery.data.summary.approvalStatus}</Badge></div>
                <div><span className="text-content-secondary">Snapshot:</span> <strong>v{objectDetailQuery.data.schemaVersion}</strong></div>
              </div>

              {Object.keys(objectDetailQuery.data.extendedProperties).length > 0 && (
                <div className="rounded-lg border border-border p-3">
                  <div className="font-semibold text-content-primary mb-1.5">Extended Properties (SQL Server)</div>
                  {Object.entries(objectDetailQuery.data.extendedProperties).map(([k, v]) => (
                    <div key={k} className="text-content-secondary"><strong>{k}:</strong> {v}</div>
                  ))}
                </div>
              )}

              <div className="rounded-lg border border-border p-3">
                <div className="font-semibold text-content-primary mb-1.5">
                  Chỉ mục & Ràng buộc ({objectDetailQuery.data.indexes.length})
                </div>
                <div className="space-y-1">
                  {objectDetailQuery.data.indexes.map((idx) => (
                    <div key={idx.indexName} className="flex flex-wrap items-center gap-2 text-content-secondary">
                      <Key className="h-3.5 w-3.5 text-primary" />
                      <code className="font-mono text-content-primary">{idx.indexName}</code>
                      {idx.isPrimaryKey && <Badge variant="primary">PK</Badge>}
                      {idx.isUnique && !idx.isPrimaryKey && <Badge variant="success">UNIQUE</Badge>}
                      <span>({idx.columns.join(', ')})</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {detailTab === 'columns' && (
            <div className="space-y-3">
              <Input
                placeholder="Lọc theo tên cột, kiểu SQL hoặc tên nghiệp vụ..."
                value={colSearch}
                onChange={(e) => setColSearch(e.target.value)}
              />
              <div className="max-h-96 overflow-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-surface-muted text-content-secondary">
                    <tr>
                      <th className="px-3 py-2">Cột</th>
                      <th className="px-3 py-2">Kiểu SQL</th>
                      <th className="px-3 py-2">Khóa / Thuộc tính</th>
                      <th className="px-3 py-2">Tên nghiệp vụ</th>
                      <th className="px-3 py-2">Phân loại</th>
                      <th className="px-3 py-2 text-right">Từ điển</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(columnsQuery.data?.items ?? []).map((c) => (
                      <tr key={c.id} className="hover:bg-surface-muted/30">
                        <td className="px-3 py-2 font-mono font-medium text-content-primary">{c.columnName}</td>
                        <td className="px-3 py-2 text-content-secondary">
                          {c.sqlDataType}
                          {c.precision ? `(${c.precision},${c.scale ?? 0})` : c.maxLength && c.sqlDataType.includes('char') ? `(${c.maxLength === -1 ? 'max' : c.maxLength})` : ''}
                          {c.isNullable ? ' NULL' : ' NOT NULL'}
                        </td>
                        <td className="px-3 py-2 space-x-1">
                          {c.isPrimaryKey && <Badge variant="primary">PK#{c.primaryKeyOrdinal}</Badge>}
                          {c.isForeignKey && <Badge variant="success">FK</Badge>}
                          {c.isUnique && !c.isPrimaryKey && <Badge variant="outline">UQ</Badge>}
                          {c.isComputed && <Badge variant="warning">Computed</Badge>}
                        </td>
                        <td className="px-3 py-2 text-content-secondary">
                          {c.businessName || c.localSuggestion?.suggestedBusinessName || '—'}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant={c.dataClassification === 'RESTRICTED' ? 'danger' : 'outline'}>
                            {c.dataClassification}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedColumnName(c.columnName);
                              setDetailTab('dictionary');
                            }}
                          >
                            Từ điển & Giá trị
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {detailTab === 'keys' && (
            <div className="space-y-3 text-xs">
              <div className="font-semibold text-content-primary">
                Quan hệ Foreign Key liên quan ({(relsQuery.data ?? []).length})
              </div>
              {(relsQuery.data ?? []).length === 0 ? (
                <div className="text-content-secondary">Không có quan hệ khóa ngoại trực tiếp với bảng này.</div>
              ) : (
                <div className="space-y-2">
                  {(relsQuery.data ?? []).map((r) => (
                    <div key={r.id} className="rounded-lg border border-border bg-background/50 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-mono font-semibold text-content-primary">
                          {r.sourceSchemaName}.{r.sourceObjectName} → {r.targetSchemaName}.{r.targetObjectName}
                        </div>
                        <div className="flex gap-1.5">
                          <Badge variant="primary">{r.evidenceType}</Badge>
                          <Badge variant="outline">{r.cardinalityCandidate}</Badge>
                        </div>
                      </div>
                      <div className="mt-1 text-content-secondary">
                        FK: <code>{r.foreignKeyName}</code> • Cột nối:{' '}
                        {r.joinColumns.map((j) => `${j.sourceColumn} = ${j.targetColumn}`).join(', ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {detailTab === 'diagram' && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-content-secondary">
                  <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-5 bg-primary" /> Foreign Key thực tế</span>
                  <span className="flex items-center gap-1"><span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-amber-500" /> Suy luận</span>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(0.6, z - 0.15))} leftIcon={<ZoomOut className="h-3.5 w-3.5" />}>Thu nhỏ</Button>
                  <Button size="sm" variant="outline" onClick={() => setZoom(1)}>100%</Button>
                  <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(1.6, z + 0.15))} leftIcon={<ZoomIn className="h-3.5 w-3.5" />}>Phóng to</Button>
                </div>
              </div>
              <div className="overflow-auto rounded-lg border border-border bg-background/60 p-2">
                <svg width={660 * zoom} height={310 * zoom} viewBox="0 0 660 310" className="mx-auto">
                  {diagramData.rels.map((r) => {
                    const s = diagramData.pos.get(r.sourceObjectId);
                    const t = diagramData.pos.get(r.targetObjectId);
                    if (!s || !t) return null;
                    return (
                      <line
                        key={r.id}
                        x1={s.x}
                        y1={s.y}
                        x2={t.x}
                        y2={t.y}
                        stroke={r.evidenceType === 'ActualForeignKey' ? '#0E6481' : '#d97706'}
                        strokeWidth={2}
                        strokeDasharray={r.evidenceType === 'ActualForeignKey' ? undefined : '5,4'}
                      />
                    );
                  })}
                  {diagramData.nodes.map((n) => (
                    <g key={n.id} transform={`translate(${n.x - 85}, ${n.y - 20})`} onClick={() => setSelectedObjectId(n.id)} style={{ cursor: 'pointer' }}>
                      <rect
                        width={170}
                        height={40}
                        rx={8}
                        fill={n.isCenter ? '#0E6481' : '#ffffff'}
                        stroke="#0E6481"
                        strokeWidth={n.isCenter ? 2 : 1.2}
                      />
                      <text
                        x={85}
                        y={24}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={n.isCenter ? 'bold' : 'normal'}
                        fill={n.isCenter ? '#ffffff' : '#0f172a'}
                      >
                        {n.label.length > 24 ? n.label.slice(0, 23) + '…' : n.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </div>
          )}

          {detailTab === 'dictionary' && (
            <BusinessDataDictionaryPanel
              dataSourceId={activeSourceId}
              dataSourceCode={sources.find((s) => s.id === activeSourceId)?.dataSourceCode ?? ''}
              objectDetail={objectDetailQuery.data}
              columns={columnsQuery.data?.items ?? []}
              selectedColumnName={selectedColumnName}
              onSelectColumnName={setSelectedColumnName}
            />
          )}

          {detailTab === 'drift' && (
            <div className="space-y-5 text-xs">
              {/* Snapshots & Drift Compare */}
              <div className="rounded-lg border border-border bg-background/50 p-3 space-y-3">
                <div className="flex items-center gap-1.5 font-semibold text-content-primary">
                  <GitBranch className="h-4 w-4 text-primary" />
                  Lịch sử Schema Snapshots ({snapshots.length}) & So sánh Drift
                </div>
                {snapshots.length >= 2 && (
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="w-48">
                      <Select
                        label="Từ Snapshot"
                        value={fromSnapId}
                        onChange={setFromSnapId}
                        options={snapshots.map((s) => ({ value: s.id, label: `v${s.schemaVersion} (${formatDateTime(s.startedAt)})` }))}
                      />
                    </div>
                    <div className="w-48">
                      <Select
                        label="Đến Snapshot"
                        value={toSnapId}
                        onChange={setToSnapId}
                        options={snapshots.map((s) => ({ value: s.id, label: `v${s.schemaVersion} (${formatDateTime(s.startedAt)})` }))}
                      />
                    </div>
                    <Button size="sm" onClick={() => compareMutation.mutate()} disabled={!fromSnapId || !toSnapId} isLoading={compareMutation.isPending}>
                      So sánh Drift
                    </Button>
                  </div>
                )}
                {driftResult && (
                  <div className="rounded-lg border border-border bg-surface p-3 space-y-2">
                    <div className="font-semibold">
                      v{driftResult.fromSchemaVersion} → v{driftResult.toSchemaVersion}: {driftResult.items.length} thay đổi
                      {driftResult.hasBreakingDrift && <Badge variant="danger" className="ml-2">Breaking</Badge>}
                    </div>
                    {driftResult.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between border-t border-border/60 pt-1.5">
                        <span>{it.message}</span>
                        <Badge variant={it.severity === 'Breaking' || it.severity === 'PermissionVisibilityChange' ? 'danger' : 'outline'}>{it.severity}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Metadata Import Foundation */}
              <div className="rounded-lg border border-border bg-background/50 p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-content-primary">
                    <Upload className="h-4 w-4 text-primary" />
                    Import Data Dictionary (JSON / CSV-Excel / Offline DDL — Mặc định Draft)
                  </div>
                  <a
                    href="/api/db-intelligence/import/template"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 text-primary hover:bg-primary/5"
                  >
                    <Download className="h-3.5 w-3.5" /> Tải mẫu CSV/Excel
                  </a>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Select
                    label="Định dạng"
                    value={importFormat}
                    onChange={(v) => setImportFormat(v as 'Json' | 'CsvExcel' | 'OfflineDdl')}
                    options={[
                      { value: 'CsvExcel', label: 'CSV / Excel Data Dictionary' },
                      { value: 'Json', label: 'JSON Metadata (v1.0)' },
                      { value: 'OfflineDdl', label: 'Offline SQL DDL (Parse-only)' },
                    ]}
                  />
                </div>
                <textarea
                  rows={4}
                  value={importContent}
                  onChange={(e) => setImportContent(e.target.value)}
                  placeholder="Dán nội dung CSV/Excel, JSON (schemaVersion: 1.0) hoặc CREATE TABLE DDL (chỉ đọc cấu trúc, không thực thi SQL)..."
                  className="w-full rounded-lg border border-border bg-background p-2.5 font-mono text-xs text-content-primary focus:border-primary focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => previewImportMutation.mutate()} disabled={!importContent.trim()} isLoading={previewImportMutation.isPending} leftIcon={<Layers className="h-3.5 w-3.5" />}>
                    Xem trước & Kiểm tra xung đột
                  </Button>
                  {importPreview && importPreview.isValid && (
                    <Button size="sm" onClick={() => confirmImportMutation.mutate()} isLoading={confirmImportMutation.isPending}>
                      Xác nhận Import ({importPreview.matchedUpdatesCount + importPreview.conflictCount + importPreview.draftAdditionsCount} mục)
                    </Button>
                  )}
                </div>
                {importPreview && (
                  <div className="rounded-lg border border-border bg-surface p-2.5 space-y-1">
                    <div>
                      Tổng: <strong>{importPreview.totalEntries}</strong> • Cập nhật: <strong>{importPreview.matchedUpdatesCount}</strong> • Xung đột: <strong>{importPreview.conflictCount}</strong> • Trùng: <strong>{importPreview.duplicateCount}</strong>
                    </div>
                    {importPreview.errors.map((e, i) => <div key={i} className="text-danger">{e}</div>)}
                    {importPreview.warnings.map((w, i) => <div key={i} className="text-amber-600">{w}</div>)}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
