import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GitFork, Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/ui';
import type {
  QueryContextColumnDto,
  QueryContextRelationshipDto,
  QueryContextTableDto,
} from '@/services/aiQueryContextPreviewService';

export interface QueryContextRelationshipGraphProps {
  tables: QueryContextTableDto[];
  columns: QueryContextColumnDto[];
  relationships: QueryContextRelationshipDto[];
}

interface ErdColumnRow {
  name: string;
  dataType: string | null;
  isPk: boolean;
  isFk: boolean;
  isRelKey: boolean;
}

interface ErdNode {
  key: string;
  displayName: string;
  schemaName: string | null;
  tableName: string;
  expansionDepth: number | null;
  totalColumnCount: number;
  visibleColumns: ErdColumnRow[];
  hiddenColumnCount: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ErdEdge {
  index: number;
  fromKey: string;
  toKey: string;
  fromTable: string;
  fromColumn: string | null;
  toTable: string;
  toColumn: string | null;
  cardinality: string | null;
  meaning: string | null;
  pathD: string;
  labelX: number;
  labelY: number;
  labelText: string;
}

const HEADER_HEIGHT = 42;
const ROW_HEIGHT = 22;
const BODY_PADDING_Y = 8;
const MAX_ROWS_PER_CARD = 7;
const VIEWPORT_HEIGHT = 500;

function normalizeKey(schema: string | null | undefined, table: string | null | undefined): string {
  const s = (schema ?? '').trim().toLowerCase();
  const t = (table ?? '').trim().toLowerCase();
  return s ? `${s}.${t}` : t;
}

function buildDisplayName(
  schema: string | null | undefined,
  table: string | null | undefined,
): string {
  const t = (table ?? '').trim();
  const s = (schema ?? '').trim();
  return s ? `${s}.${t}` : t;
}

export const QueryContextRelationshipGraph: React.FC<QueryContextRelationshipGraphProps> = ({
  tables,
  columns,
  relationships,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(
    null,
  );
  const [hoveredNodeKey, setHoveredNodeKey] = useState<string | null>(null);
  const [hoveredEdgeIdx, setHoveredEdgeIdx] = useState<number | null>(null);

  const { nodes, edges, canvasWidth, canvasHeight } = useMemo(() => {
    if (relationships.length === 0 && tables.length === 0) {
      return { nodes: [] as ErdNode[], edges: [] as ErdEdge[], canvasWidth: 640, canvasHeight: 320 };
    }

    // Map metadata bảng theo cả schema.table và tableName thuần
    const tableMetaByFull = new Map<string, QueryContextTableDto>();
    const tableMetaByName = new Map<string, QueryContextTableDto>();
    for (const t of tables) {
      if (!t.objectName) continue;
      const fullKey = normalizeKey(t.schemaName, t.objectName);
      const nameKey = t.objectName.trim().toLowerCase();
      if (!tableMetaByFull.has(fullKey)) tableMetaByFull.set(fullKey, t);
      if (!tableMetaByName.has(nameKey)) tableMetaByName.set(nameKey, t);
    }

    // Đánh dấu các cột xuất hiện trong quan hệ
    const relColumnSet = new Set<string>();
    for (const r of relationships) {
      if (r.fromTable && r.fromColumn) {
        relColumnSet.add(`${r.fromTable.trim().toLowerCase()}::${r.fromColumn.trim().toLowerCase()}`);
      }
      if (r.toTable && r.toColumn) {
        relColumnSet.add(`${r.toTable.trim().toLowerCase()}::${r.toColumn.trim().toLowerCase()}`);
      }
    }

    // Thu thập danh sách bảng duy nhất từ relationships & tables
    const nodeSeedMap = new Map<
      string,
      {
        key: string;
        displayName: string;
        schemaName: string | null;
        tableName: string;
        expansionDepth: number | null;
      }
    >();

    const ensureSeed = (schema: string | null, table: string | null) => {
      const cleanTable = (table ?? '').trim();
      if (!cleanTable) return null;
      const meta =
        tableMetaByFull.get(normalizeKey(schema, cleanTable)) ??
        tableMetaByName.get(cleanTable.toLowerCase()) ??
        null;
      const resolvedSchema = meta?.schemaName ?? (schema?.trim() || null);
      const resolvedTable = meta?.objectName ?? cleanTable;
      const key = resolvedTable.toLowerCase();
      if (!nodeSeedMap.has(key)) {
        nodeSeedMap.set(key, {
          key,
          displayName: buildDisplayName(resolvedSchema, resolvedTable),
          schemaName: resolvedSchema,
          tableName: resolvedTable,
          expansionDepth: meta?.expansionDepth ?? null,
        });
      }
      return key;
    };

    for (const rel of relationships) {
      ensureSeed(rel.fromSchema, rel.fromTable);
      ensureSeed(rel.toSchema, rel.toTable);
    }
    for (const t of tables) {
      ensureSeed(t.schemaName, t.objectName);
    }

    // Nhóm cột theo bảng (ưu tiên PK, FK, cột tham gia quan hệ)
    const columnsByTableKey = new Map<string, ErdColumnRow[]>();
    for (const col of columns) {
      const tKey = (col.tableName ?? '').trim().toLowerCase();
      const cName = (col.columnName ?? '').trim();
      if (!tKey || !cName) continue;
      const list = columnsByTableKey.get(tKey) ?? [];
      if (!list.some((x) => x.name.toLowerCase() === cName.toLowerCase())) {
        list.push({
          name: cName,
          dataType: col.dataType,
          isPk: col.isPrimaryKey,
          isFk: col.isForeignKey,
          isRelKey: relColumnSet.has(`${tKey}::${cName.toLowerCase()}`),
        });
      }
      columnsByTableKey.set(tKey, list);
    }

    // Bổ sung cột từ relationship nếu bảng chưa có trong requiredColumns
    for (const rel of relationships) {
      const pairs: Array<[string | null, string | null]> = [
        [rel.fromTable, rel.fromColumn],
        [rel.toTable, rel.toColumn],
      ];
      for (const [tbl, col] of pairs) {
        const tKey = (tbl ?? '').trim().toLowerCase();
        const cName = (col ?? '').trim();
        if (!tKey || !cName) continue;
        const list = columnsByTableKey.get(tKey) ?? [];
        if (!list.some((x) => x.name.toLowerCase() === cName.toLowerCase())) {
          list.push({
            name: cName,
            dataType: null,
            isPk: false,
            isFk: false,
            isRelKey: true,
          });
          columnsByTableKey.set(tKey, list);
        }
      }
    }

    // Phân tầng cột (layer) dựa trên expansionDepth; nếu thiếu thì phân theo số lượng liên kết
    const degreeMap = new Map<string, number>();
    for (const rel of relationships) {
      const fk = (rel.fromTable ?? '').trim().toLowerCase();
      const tk = (rel.toTable ?? '').trim().toLowerCase();
      if (fk) degreeMap.set(fk, (degreeMap.get(fk) ?? 0) + 1);
      if (tk) degreeMap.set(tk, (degreeMap.get(tk) ?? 0) + 1);
    }

    const layerGroups = new Map<number, string[]>();
    const allSeeds = Array.from(nodeSeedMap.values()).sort((a, b) => {
      const da = a.expansionDepth ?? 99;
      const db = b.expansionDepth ?? 99;
      if (da !== db) return da - db;
      return (degreeMap.get(b.key) ?? 0) - (degreeMap.get(a.key) ?? 0);
    });

    for (const seed of allSeeds) {
      const layer =
        seed.expansionDepth !== null && seed.expansionDepth >= 0
          ? Math.min(seed.expansionDepth, 3)
          : (degreeMap.get(seed.key) ?? 0) >= 2
            ? 0
            : 1;
      const bucket = layerGroups.get(layer) ?? [];
      bucket.push(seed.key);
      layerGroups.set(layer, bucket);
    }

    // Chuẩn hóa chỉ số layer liên tục 0..N; nếu tất cả nằm 1 layer và > 3 node thì chia 2-3 cột gọn gàng
    let orderedLayers = Array.from(layerGroups.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, keys]) => keys);

    if (orderedLayers.length === 1 && orderedLayers[0].length > 3) {
      const flat = orderedLayers[0];
      const splitColCount = Math.min(3, Math.ceil(flat.length / 2));
      const newLayers: string[][] = Array.from({ length: splitColCount }, () => []);
      flat.forEach((k, idx) => {
        newLayers[idx % splitColCount].push(k);
      });
      orderedLayers = newLayers;
    }

    // Tạo kích thước từng card để không cắt tên bảng
    const buildNodeMetrics = (key: string) => {
      const seed = nodeSeedMap.get(key)!;
      const rawCols = [...(columnsByTableKey.get(key) ?? [])].sort((a, b) => {
        const score = (c: ErdColumnRow) =>
          (c.isPk ? 4 : 0) + (c.isRelKey ? 3 : 0) + (c.isFk ? 2 : 0);
        return score(b) - score(a);
      });

      const visibleColumns = rawCols.slice(0, MAX_ROWS_PER_CARD);
      const hiddenColumnCount = Math.max(0, rawCols.length - visibleColumns.length);
      const displayRowsCount = visibleColumns.length + (hiddenColumnCount > 0 ? 1 : 0);

      const maxColLen = visibleColumns.reduce(
        (acc, c) => Math.max(acc, c.name.length + (c.dataType ? c.dataType.length + 3 : 0)),
        0,
      );
      const widthByTitle = seed.displayName.length * 7.6 + 96;
      const widthByCol = maxColLen * 6.5 + 72;
      const width = Math.max(250, Math.min(380, Math.ceil(Math.max(widthByTitle, widthByCol))));
      const height =
        HEADER_HEIGHT +
        (displayRowsCount > 0 ? displayRowsCount * ROW_HEIGHT + BODY_PADDING_Y * 2 : 28);

      return {
        seed,
        rawCols,
        visibleColumns,
        hiddenColumnCount,
        width,
        height,
      };
    };

    const padX = 32;
    const padY = 28;
    const colGap = 110;
    const rowGap = 32;

    const computedNodes: ErdNode[] = [];
    let currentX = padX;
    let maxLayerHeight = 0;

    for (const layerKeys of orderedLayers) {
      const metricsList = layerKeys.map(buildNodeMetrics);
      const layerWidth = metricsList.reduce((m, item) => Math.max(m, item.width), 250);
      let currentY = padY;

      for (const m of metricsList) {
        computedNodes.push({
          key: m.seed.key,
          displayName: m.seed.displayName,
          schemaName: m.seed.schemaName,
          tableName: m.seed.tableName,
          expansionDepth: m.seed.expansionDepth,
          totalColumnCount: m.rawCols.length,
          visibleColumns: m.visibleColumns,
          hiddenColumnCount: m.hiddenColumnCount,
          x: currentX,
          y: currentY,
          width: layerWidth,
          height: m.height,
        });
        currentY += m.height + rowGap;
      }

      maxLayerHeight = Math.max(maxLayerHeight, currentY - rowGap + padY);
      currentX += layerWidth + colGap;
    }

    const totalWidth = Math.max(560, currentX - colGap + padX);
    const totalHeight = Math.max(300, maxLayerHeight);

    const nodeByKey = new Map<string, ErdNode>();
    for (const n of computedNodes) {
      nodeByKey.set(n.key, n);
    }

    // Đếm cặp node trùng nhau để tách offset đường cong và nhãn không đè lên nhau
    const pairCountMap = new Map<string, number>();
    const pairSeenMap = new Map<string, number>();
    for (const rel of relationships) {
      const fk = (rel.fromTable ?? '').trim().toLowerCase();
      const tk = (rel.toTable ?? '').trim().toLowerCase();
      if (!fk || !tk) continue;
      const pairKey = [fk, tk].sort().join('<>');
      pairCountMap.set(pairKey, (pairCountMap.get(pairKey) ?? 0) + 1);
    }

    const computedEdges: ErdEdge[] = [];
    relationships.forEach((rel, idx) => {
      const fk = (rel.fromTable ?? '').trim().toLowerCase();
      const tk = (rel.toTable ?? '').trim().toLowerCase();
      const fromNode = nodeByKey.get(fk);
      const toNode = nodeByKey.get(tk);
      if (!fromNode || !toNode) return;

      const pairKey = [fk, tk].sort().join('<>');
      const totalInPair = pairCountMap.get(pairKey) ?? 1;
      const indexInPair = pairSeenMap.get(pairKey) ?? 0;
      pairSeenMap.set(pairKey, indexInPair + 1);
      const offsetSlot = indexInPair - (totalInPair - 1) / 2;

      let startX: number;
      let startY: number;
      let endX: number;
      let endY: number;
      let pathD: string;
      let labelX: number;
      let labelY: number;

      if (fromNode.key === toNode.key) {
        // Self-join loop ở cạnh phải node
        startX = fromNode.x + fromNode.width;
        startY = fromNode.y + HEADER_HEIGHT / 2;
        endX = fromNode.x + fromNode.width;
        endY = fromNode.y + Math.min(fromNode.height - 12, HEADER_HEIGHT + 24);
        const loopOffset = 48 + Math.abs(offsetSlot) * 24;
        pathD = `M ${startX} ${startY} C ${startX + loopOffset} ${startY - 24}, ${endX + loopOffset} ${endY + 24}, ${endX} ${endY}`;
        labelX = startX + loopOffset + 8;
        labelY = (startY + endY) / 2;
      } else {
        const fromCenterX = fromNode.x + fromNode.width / 2;
        const toCenterX = toNode.x + toNode.width / 2;
        const isSameColumn = Math.abs(fromCenterX - toCenterX) < 30;

        if (isSameColumn) {
          // 2 bảng cùng cột dọc → nối qua cạnh phải tạo vòng cung rõ ràng
          const sideOffset = 52 + offsetSlot * 24 + (idx % 3) * 14;
          startX = fromNode.x + fromNode.width;
          startY = fromNode.y + HEADER_HEIGHT / 2 + offsetSlot * 10;
          endX = toNode.x + toNode.width;
          endY = toNode.y + HEADER_HEIGHT / 2 + offsetSlot * 10;
          const ctrlX = Math.max(startX, endX) + sideOffset;
          pathD = `M ${startX} ${startY} C ${ctrlX} ${startY}, ${ctrlX} ${endY}, ${endX} ${endY}`;
          labelX = ctrlX - 10;
          labelY = (startY + endY) / 2;
        } else {
          const fromIsLeft = fromCenterX < toCenterX;
          startX = fromIsLeft ? fromNode.x + fromNode.width : fromNode.x;
          endX = fromIsLeft ? toNode.x : toNode.x + toNode.width;
          startY = fromNode.y + Math.min(fromNode.height / 2, HEADER_HEIGHT + 18) + offsetSlot * 14;
          endY = toNode.y + Math.min(toNode.height / 2, HEADER_HEIGHT + 18) + offsetSlot * 14;

          const dx = Math.max(44, Math.abs(endX - startX) * 0.45);
          const cp1x = fromIsLeft ? startX + dx : startX - dx;
          const cp2x = fromIsLeft ? endX - dx : endX + dx;
          const curveShift = offsetSlot * 26;
          pathD = `M ${startX} ${startY} C ${cp1x} ${startY + curveShift}, ${cp2x} ${endY + curveShift}, ${endX} ${endY}`;
          labelX = (startX + endX) / 2;
          labelY = (startY + endY) / 2 + curveShift * 0.6;
        }
      }

      const colText = [rel.fromColumn, rel.toColumn].filter(Boolean).join(' → ');
      const cardText = rel.cardinality ? ` (${rel.cardinality})` : '';

      computedEdges.push({
        index: idx,
        fromKey: fromNode.key,
        toKey: toNode.key,
        fromTable: fromNode.displayName,
        fromColumn: rel.fromColumn,
        toTable: toNode.displayName,
        toColumn: rel.toColumn,
        cardinality: rel.cardinality,
        meaning: rel.meaning,
        pathD,
        labelX,
        labelY,
        labelText: `${colText || 'JOIN'}${cardText}`,
      });
    });

    return {
      nodes: computedNodes,
      edges: computedEdges,
      canvasWidth: totalWidth,
      canvasHeight: totalHeight,
    };
  }, [tables, columns, relationships]);

  const handleFitView = useCallback(() => {
    const el = containerRef.current;
    if (!el || canvasWidth <= 0 || canvasHeight <= 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const availW = Math.max(320, el.clientWidth - 24);
    const availH = VIEWPORT_HEIGHT - 24;
    const fitScale = Math.min(1, availW / canvasWidth, availH / canvasHeight);
    const rounded = Math.max(0.4, Math.min(1.25, Math.round(fitScale * 100) / 100));
    const offsetX = Math.max(0, (el.clientWidth - canvasWidth * rounded) / 2);
    const offsetY = Math.max(0, (VIEWPORT_HEIGHT - canvasHeight * rounded) / 2);
    setZoom(rounded);
    setPan({ x: offsetX, y: offsetY });
  }, [canvasWidth, canvasHeight]);

  useEffect(() => {
    handleFitView();
  }, [handleFitView]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning || !panStartRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setPan({
      x: panStartRef.current.originX + dx,
      y: panStartRef.current.originY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning) return;
    setIsPanning(false);
    panStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  if (relationships.length === 0 && nodes.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-background/50 p-4 text-xs text-content-secondary">
        <GitFork className="h-4 w-4 shrink-0" />
        <span>Chưa có quan hệ dữ liệu giữa các bảng để vẽ sơ đồ ERD.</span>
      </div>
    );
  }

  const activeEdge = hoveredEdgeIdx !== null ? edges.find((e) => e.index === hoveredEdgeIdx) : null;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      {/* Toolbar điều khiển ERD */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/60 px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-content-primary">
            Sơ đồ ERD quan hệ ({nodes.length} bảng · {edges.length} liên kết)
          </span>
          <div className="flex items-center gap-3 text-[11px] text-content-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm border-2"
                style={{ borderColor: 'var(--color-primary)', backgroundColor: 'var(--color-primary-light)' }}
              />
              Bảng gốc
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm border-2"
                style={{ borderColor: 'var(--color-warning)' }}
              />
              Bảng mở rộng
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.max(0.4, Math.round((z - 0.15) * 100) / 100))}
            aria-label="Thu nhỏ sơ đồ"
            leftIcon={<ZoomOut className="h-3.5 w-3.5" />}
          >
            Thu nhỏ
          </Button>
          <span className="min-w-[46px] text-center font-mono text-[11px] text-content-secondary tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setZoom((z) => Math.min(1.8, Math.round((z + 0.15) * 100) / 100))}
            aria-label="Phóng to sơ đồ"
            leftIcon={<ZoomIn className="h-3.5 w-3.5" />}
          >
            Phóng to
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleFitView}
            leftIcon={<Maximize2 className="h-3.5 w-3.5" />}
          >
            Vừa khung
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setZoom(1);
              setPan({ x: 16, y: 16 });
            }}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            100%
          </Button>
        </div>
      </div>

      {/* Vùng canvas SVG hỗ trợ Pan & Zoom */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ height: `${VIEWPORT_HEIGHT}px`, touchAction: 'none' }}
        className={`relative w-full overflow-hidden bg-background/40 select-none ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Nền lưới nhẹ */}
        <svg
          width="100%"
          height="100%"
          className="block"
          role="img"
          aria-label="Sơ đồ ERD quan hệ giữa các bảng liên quan"
        >
          <defs>
            <pattern id="vai-erd-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle
                cx="1"
                cy="1"
                r="1"
                style={{ fill: 'var(--color-border)' }}
                fillOpacity={0.55}
              />
            </pattern>
            <marker
              id="vai-erd-arrow"
              markerWidth="9"
              markerHeight="9"
              refX="8"
              refY="4.5"
              orient="auto"
            >
              <path d="M0,1 L8,4.5 L0,8 z" style={{ fill: 'var(--color-primary)' }} />
            </marker>
            <marker
              id="vai-erd-arrow-dim"
              markerWidth="9"
              markerHeight="9"
              refX="8"
              refY="4.5"
              orient="auto"
            >
              <path
                d="M0,1 L8,4.5 L0,8 z"
                style={{ fill: 'var(--color-text-secondary)' }}
                fillOpacity={0.45}
              />
            </marker>
          </defs>

          <rect width="100%" height="100%" fill="url(#vai-erd-grid)" />

          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            {/* Đường nối quan hệ */}
            {edges.map((edge) => {
              const isHighlighted =
                hoveredEdgeIdx === edge.index ||
                (hoveredNodeKey !== null &&
                  (edge.fromKey === hoveredNodeKey || edge.toKey === hoveredNodeKey));
              const isDimmed =
                (hoveredNodeKey !== null || hoveredEdgeIdx !== null) && !isHighlighted;

              const pillWidth = Math.max(88, Math.min(240, edge.labelText.length * 6.4 + 18));
              const displayLabel =
                edge.labelText.length > 34 ? `${edge.labelText.slice(0, 32)}…` : edge.labelText;

              return (
                <g
                  key={`${edge.fromKey}-${edge.toKey}-${edge.index}`}
                  onMouseEnter={() => setHoveredEdgeIdx(edge.index)}
                  onMouseLeave={() => setHoveredEdgeIdx(null)}
                  style={{ cursor: 'pointer' }}
                >
                  {/* Vùng hit vô hình rộng để dễ hover */}
                  <path d={edge.pathD} fill="none" stroke="transparent" strokeWidth={14} />
                  <path
                    d={edge.pathD}
                    fill="none"
                    strokeWidth={isHighlighted ? 2.5 : 1.75}
                    style={{
                      stroke: isDimmed ? 'var(--color-text-secondary)' : 'var(--color-primary)',
                      strokeOpacity: isDimmed ? 0.28 : isHighlighted ? 1 : 0.8,
                    }}
                    markerEnd={isDimmed ? 'url(#vai-erd-arrow-dim)' : 'url(#vai-erd-arrow)'}
                  />

                  <g transform={`translate(${edge.labelX}, ${edge.labelY})`}>
                    <rect
                      x={-pillWidth / 2}
                      y={-11}
                      width={pillWidth}
                      height={22}
                      rx={6}
                      style={{
                        fill: 'var(--color-surface)',
                        stroke: isHighlighted ? 'var(--color-primary)' : 'var(--color-border)',
                        strokeWidth: isHighlighted ? 1.5 : 1,
                        opacity: isDimmed ? 0.45 : 0.96,
                      }}
                    />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      style={{
                        fill: isHighlighted
                          ? 'var(--color-primary)'
                          : 'var(--color-text-primary)',
                        fontSize: '10.5px',
                        fontFamily: 'JetBrains Mono, Consolas, monospace',
                        fontWeight: isHighlighted ? 600 : 500,
                        opacity: isDimmed ? 0.5 : 1,
                      }}
                    >
                      {displayLabel}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Node bảng ERD */}
            {nodes.map((node) => {
              const isRoot = node.expansionDepth === 0 || node.expansionDepth === null;
              const isNodeHovered = hoveredNodeKey === node.key;
              const isConnectedToHoveredEdge =
                hoveredEdgeIdx !== null &&
                edges.some(
                  (e) =>
                    e.index === hoveredEdgeIdx &&
                    (e.fromKey === node.key || e.toKey === node.key),
                );
              const borderStroke = isNodeHovered || isConnectedToHoveredEdge
                ? 'var(--color-primary)'
                : isRoot
                  ? 'var(--color-primary)'
                  : 'var(--color-warning)';

              const depthLabel =
                node.expansionDepth === 0
                  ? 'Gốc'
                  : node.expansionDepth !== null
                    ? `+${node.expansionDepth}`
                    : '';

              return (
                <g
                  key={node.key}
                  transform={`translate(${node.x}, ${node.y})`}
                  onMouseEnter={() => setHoveredNodeKey(node.key)}
                  onMouseLeave={() => setHoveredNodeKey(null)}
                  style={{ cursor: 'default' }}
                >
                  {/* Card nền */}
                  <rect
                    width={node.width}
                    height={node.height}
                    rx={10}
                    ry={10}
                    style={{
                      fill: 'var(--color-surface)',
                      stroke: borderStroke,
                      strokeWidth: isNodeHovered ? 2.2 : 1.5,
                    }}
                  />

                  {/* Header nền */}
                  <path
                    d={`M 0 10 Q 0 0 10 0 L ${node.width - 10} 0 Q ${node.width} 0 ${node.width} 10 L ${node.width} ${HEADER_HEIGHT} L 0 ${HEADER_HEIGHT} Z`}
                    style={{
                      fill: isRoot ? 'var(--color-primary-light)' : 'var(--color-surface-muted)',
                    }}
                  />
                  <line
                    x1={0}
                    y1={HEADER_HEIGHT}
                    x2={node.width}
                    y2={HEADER_HEIGHT}
                    style={{ stroke: 'var(--color-border)', strokeWidth: 1 }}
                  />

                  {/* Tên bảng đầy đủ */}
                  <text
                    x={12}
                    y={25}
                    style={{
                      fill: 'var(--color-text-primary)',
                      fontSize: '12px',
                      fontWeight: 700,
                      fontFamily: 'JetBrains Mono, Consolas, monospace',
                    }}
                  >
                    {node.displayName}
                  </text>

                  {/* Badge độ sâu & số cột */}
                  <text
                    x={node.width - 10}
                    y={25}
                    textAnchor="end"
                    style={{
                      fill: 'var(--color-text-secondary)',
                      fontSize: '10.5px',
                      fontWeight: 600,
                    }}
                  >
                    {[depthLabel, node.totalColumnCount > 0 ? `${node.totalColumnCount} cột` : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </text>

                  {/* Danh sách cột trong card */}
                  {node.visibleColumns.length === 0 ? (
                    <text
                      x={12}
                      y={HEADER_HEIGHT + 18}
                      style={{
                        fill: 'var(--color-text-muted)',
                        fontSize: '11px',
                        fontStyle: 'italic',
                      }}
                    >
                      Không có cột chi tiết
                    </text>
                  ) : (
                    node.visibleColumns.map((col, rIdx) => {
                      const rowY = HEADER_HEIGHT + BODY_PADDING_Y + rIdx * ROW_HEIGHT + 14;
                      const keyTag = col.isPk ? 'PK' : col.isFk ? 'FK' : col.isRelKey ? 'JOIN' : '';
                      return (
                        <g key={`${node.key}-${col.name}`}>
                          {keyTag && (
                            <text
                              x={12}
                              y={rowY}
                              style={{
                                fill: col.isPk ? 'var(--color-primary)' : 'var(--color-warning)',
                                fontSize: '9.5px',
                                fontWeight: 700,
                                fontFamily: 'JetBrains Mono, Consolas, monospace',
                              }}
                            >
                              {keyTag}
                            </text>
                          )}
                          <text
                            x={keyTag ? 44 : 12}
                            y={rowY}
                            style={{
                              fill: 'var(--color-text-primary)',
                              fontSize: '11px',
                              fontFamily: 'JetBrains Mono, Consolas, monospace',
                              fontWeight: col.isPk || col.isRelKey ? 600 : 400,
                            }}
                          >
                            {col.name}
                          </text>
                          {col.dataType && (
                            <text
                              x={node.width - 12}
                              y={rowY}
                              textAnchor="end"
                              style={{
                                fill: 'var(--color-text-muted)',
                                fontSize: '10px',
                                fontFamily: 'JetBrains Mono, Consolas, monospace',
                              }}
                            >
                              {col.dataType}
                            </text>
                          )}
                        </g>
                      );
                    })
                  )}

                  {node.hiddenColumnCount > 0 && (
                    <text
                      x={12}
                      y={
                        HEADER_HEIGHT +
                        BODY_PADDING_Y +
                        node.visibleColumns.length * ROW_HEIGHT +
                        14
                      }
                      style={{
                        fill: 'var(--color-text-secondary)',
                        fontSize: '10.5px',
                        fontStyle: 'italic',
                      }}
                    >
                      +{node.hiddenColumnCount} cột khác (xem chi tiết ở tab Bảng & Cột)
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Thanh thông tin chân sơ đồ */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background/60 px-3.5 py-2 text-[11px] text-content-secondary">
        {activeEdge ? (
          <div className="flex flex-wrap items-center gap-2 text-content-primary">
            <span className="font-mono font-semibold">
              {activeEdge.fromTable}
              {activeEdge.fromColumn ? `.${activeEdge.fromColumn}` : ''} → {activeEdge.toTable}
              {activeEdge.toColumn ? `.${activeEdge.toColumn}` : ''}
            </span>
            {activeEdge.cardinality && <span>({activeEdge.cardinality})</span>}
            {activeEdge.meaning && <span className="text-content-secondary">· {activeEdge.meaning}</span>}
          </div>
        ) : (
          <span>Kéo thả để di chuyển sơ đồ · Di chuột vào bảng hoặc đường nối để làm nổi bật liên kết.</span>
        )}
      </div>
    </div>
  );
};
