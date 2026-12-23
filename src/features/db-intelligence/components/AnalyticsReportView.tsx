import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BarChart3, CheckCircle2, Table as TableIcon } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import type { ChartSpec, StructuredAnalyticsResult } from '@/services/dbIntelligenceService';

interface AnalyticsReportViewProps {
  report: StructuredAnalyticsResult;
}

const renderSafeChart = (chart: ChartSpec) => {
  if (!chart.dataPoints || chart.dataPoints.length === 0) {
    return (
      <div className="rounded-lg border border-border p-4 text-center text-xs text-content-secondary">
        Không có điểm dữ liệu để vẽ biểu đồ.
      </div>
    );
  }

  if (chart.chartType === 'Line') {
    return (
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={chart.dataPoints} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey={chart.xAxisKey} tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {chart.series.map((s) => (
            <Line
              key={s.seriesKey}
              type="monotone"
              dataKey={s.seriesKey}
              name={s.label}
              stroke={s.colorHex || '#0E6481'}
              strokeWidth={2}
              dot={{ r: 3 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (chart.chartType === 'Pareto') {
    return (
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={chart.dataPoints} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey={chart.xAxisKey} tick={{ fontSize: 11 }} />
          <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
          <YAxis yAxisId="right" orientation="right" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {chart.series.map((s) =>
            s.seriesType === 'Line' ? (
              <Line
                key={s.seriesKey}
                yAxisId="right"
                type="monotone"
                dataKey={s.seriesKey}
                name={s.label}
                stroke={s.colorHex || '#F59E0B'}
                strokeWidth={2}
              />
            ) : (
              <Bar
                key={s.seriesKey}
                yAxisId="left"
                dataKey={s.seriesKey}
                name={s.label}
                fill={s.colorHex || '#0E6481'}
                radius={[4, 4, 0, 0]}
              />
            ),
          )}
        </ComposedChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={chart.dataPoints} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey={chart.xAxisKey} tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} />
        <Tooltip />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {chart.series.map((s) => (
          <Bar
            key={s.seriesKey}
            dataKey={s.seriesKey}
            name={s.label}
            fill={s.colorHex || '#0E6481'}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
};

export const AnalyticsReportView: React.FC<AnalyticsReportViewProps> = ({ report }) => {
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  return (
    <div className="space-y-4 rounded-xl border border-primary/30 bg-surface p-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <div className="text-sm font-semibold text-content-primary">{report.reportTitle}</div>
          <div className="mt-0.5 text-[11px] text-content-secondary">
            Loại phân tích: <strong>{report.analyticsType}</strong>
            {report.analysisPeriodLabel ? ` • Kỳ: ${report.analysisPeriodLabel}` : ''} • SQL: {report.sqlDurationMs}ms • Analytics: {report.analyticsDurationMs}ms
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="success">OpenAI: {report.openAiProviderRequestCount} req ({report.actualOpenAiCostVnd} đ)</Badge>
          <Button
            size="sm"
            variant={viewMode === 'chart' ? 'primary' : 'outline'}
            leftIcon={<BarChart3 className="h-3.5 w-3.5" />}
            onClick={() => setViewMode('chart')}
          >
            Biểu đồ ({report.charts.length})
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'table' ? 'primary' : 'outline'}
            leftIcon={<TableIcon className="h-3.5 w-3.5" />}
            onClick={() => setViewMode('table')}
          >
            Bảng ({report.tableRows.length})
          </Button>
        </div>
      </div>

      {/* KPI Cards (Clean light surface + top brand accent bar per Section 43) */}
      {report.summaryKpis.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {report.summaryKpis.map((kpi) => {
            const accent =
              kpi.trendPolarity === 'Positive'
                ? 'border-t-emerald-500'
                : kpi.trendPolarity === 'Negative'
                  ? 'border-t-rose-500'
                  : 'border-t-primary';
            return (
              <div
                key={kpi.metricCode}
                className={`rounded-xl border border-border border-t-4 ${accent} bg-surface p-3 shadow-sm`}
              >
                <div className="text-[11px] font-medium text-content-secondary">{kpi.title}</div>
                <div className="mt-1 text-xl font-bold text-content-primary">
                  {kpi.currentValue !== null && kpi.currentValue !== undefined
                    ? kpi.currentValue.toLocaleString('vi-VN')
                    : '—'}
                  {kpi.unit ? <span className="ml-1 text-xs font-normal text-content-secondary">{kpi.unit}</span> : null}
                </div>
                {kpi.comparisonLabel && (
                  <div className="mt-1 flex items-center justify-between text-[11px] text-content-secondary">
                    <span>{kpi.comparisonLabel}</span>
                    {kpi.growthPercent !== null && kpi.growthPercent !== undefined && (
                      <Badge variant={kpi.growthPercent >= 0 ? 'success' : 'danger'}>
                        {kpi.growthPercent >= 0 ? `+${kpi.growthPercent}%` : `${kpi.growthPercent}%`}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Charts or Data Table */}
      {viewMode === 'chart' && report.charts.length > 0 ? (
        <div className="space-y-3">
          {report.charts.map((ch) => (
            <div key={ch.chartId} className="rounded-xl border border-border bg-surface p-3">
              <div className="mb-2">
                <div className="font-semibold text-content-primary">{ch.title}</div>
                {ch.subtitle && <div className="text-[11px] text-content-secondary">{ch.subtitle}</div>}
              </div>
              {renderSafeChart(ch)}
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-surface-muted/60 text-content-secondary">
              <tr>
                {report.tableColumns.map((c) => (
                  <th key={c} className="px-3 py-2 font-semibold">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {report.tableRows.map((r, idx) => (
                <tr key={idx}>
                  {report.tableColumns.map((c) => (
                    <td key={c} className="px-3 py-2 font-mono">{String(r[c] ?? 'NULL')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Deterministic Findings */}
      {report.findings.length > 0 && (
        <div className="rounded-lg border border-border bg-surface-muted/30 p-3">
          <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-content-primary">
            <CheckCircle2 className="h-4 w-4 text-primary" /> Nhận xét định lượng (Deterministic Findings)
          </div>
          <ul className="space-y-1">
            {report.findings.map((f, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <Badge variant="outline">{f.category}</Badge>
                <span className="text-content-primary">{f.textVi}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Data Quality Warnings */}
      {report.dataQualityWarnings.length > 0 && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-amber-800 dark:text-amber-300">
          {report.dataQualityWarnings.map((w, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {w}
            </div>
          ))}
        </div>
      )}

      {/* Data Citation */}
      {report.citation && (
        <div className="rounded-lg border border-border bg-surface-muted/40 p-2.5 text-[11px] text-content-secondary">
          <strong>Nguồn dữ liệu (Citation):</strong> {report.citation.dataSourceName} • Dataset{' '}
          <code>{report.citation.datasetCode}</code> v{report.citation.datasetVersionNumber} • Mã truy vấn:{' '}
          <code>{report.citation.queryExecutionId}</code>
        </div>
      )}
    </div>
  );
};
