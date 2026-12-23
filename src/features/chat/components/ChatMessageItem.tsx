import React, { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Wrench,
} from 'lucide-react';
import { Avatar, Badge, Button, Tooltip } from '@/components/ui';
import { AuthorizedDocumentImage } from '@/components/common/AuthorizedDocumentImage';
import { DynamicIcon } from '@/components/common';
import { toast } from '@/stores/toastStore';
import { formatDateTime, formatFileSize } from '@/utils/format';
import { cn } from '@/utils/cn';
import { APP_CONFIG } from '@/lib/config';
import { httpClient } from '@/lib/axios';
import type { AIAgent, ChatMessage, MessageFeedback } from '@/types';

const EXCEL_EXPORT_LINK_PREFIX = '/api/db-intelligence/reasoning/exports/';

function triggerBlobDownload(blob: Blob, fallbackFileName: string, contentDisposition?: string) {
  let fileName = fallbackFileName;
  if (contentDisposition) {
    const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
    const asciiMatch = /filename="?([^";]+)"?/i.exec(contentDisposition);
    if (utf8Match?.[1]) {
      try {
        fileName = decodeURIComponent(utf8Match[1]);
      } catch {
        fileName = utf8Match[1];
      }
    } else if (asciiMatch?.[1]) {
      fileName = asciiMatch[1];
    }
  }
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

const INLINE_FULL_ROW_THRESHOLD = 50;
const TABLE_PAGE_SIZE = 25;

function extractTextFromReactNode(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractTextFromReactNode).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextFromReactNode(node.props.children);
  }
  return '';
}

const ExportableMarkdownTable: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const tableRef = useRef<HTMLTableElement>(null);
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  // Extract structured thead + tbody rows from React children so pagination & full-table Excel export
  // operate on ALL retrieved rows (0 OpenAI calls, 1..50 shown in full, >50 paginated with "Xem tất cả").
  const childArray = React.Children.toArray(children);
  const theadEl = childArray.find(
    (c): c is React.ReactElement<{ children?: React.ReactNode }> =>
      React.isValidElement(c) && c.type === 'thead',
  );
  const tbodyEl = childArray.find(
    (c): c is React.ReactElement<{ children?: React.ReactNode }> =>
      React.isValidElement(c) && c.type === 'tbody',
  );

  const allBodyRowEls = tbodyEl ? React.Children.toArray(tbodyEl.props.children) : [];
  const totalRows = allBodyRowEls.length;
  const needsPagination = totalRows > INLINE_FULL_ROW_THRESHOLD && !showAll;
  const totalPages = Math.max(1, Math.ceil(totalRows / TABLE_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleBodyRows = needsPagination
    ? allBodyRowEls.slice((safePage - 1) * TABLE_PAGE_SIZE, safePage * TABLE_PAGE_SIZE)
    : allBodyRowEls;

  const displayedStart = totalRows === 0 ? 0 : needsPagination ? (safePage - 1) * TABLE_PAGE_SIZE + 1 : 1;
  const displayedEnd = needsPagination ? Math.min(safePage * TABLE_PAGE_SIZE, totalRows) : totalRows;

  const handleExportTable = async () => {
    if (exporting) return;

    // Extract ALL headers & ALL rows (including non-visible pages!) directly from React children
    let headerCells: string[] = [];
    if (theadEl) {
      const headerRows = React.Children.toArray(theadEl.props.children);
      const firstRow = headerRows[0];
      if (React.isValidElement<{ children?: React.ReactNode }>(firstRow)) {
        headerCells = React.Children.toArray(firstRow.props.children).map((th) =>
          extractTextFromReactNode(th).trim(),
        );
      }
    }

    let bodyRows: string[][] = allBodyRowEls
      .filter((r): r is React.ReactElement<{ children?: React.ReactNode }> => React.isValidElement(r))
      .map((tr) =>
        React.Children.toArray(tr.props.children).map((td) => extractTextFromReactNode(td).trim()),
      );

    // Fallback to DOM ref if children structure differs
    if (headerCells.length === 0 && tableRef.current) {
      headerCells = Array.from(tableRef.current.querySelectorAll('thead tr th')).map((th) =>
        (th.textContent ?? '').trim(),
      );
      bodyRows = Array.from(tableRef.current.querySelectorAll('tbody tr')).map((tr) =>
        Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent ?? '').trim()),
      );
    }

    if (headerCells.length === 0 || bodyRows.length === 0) {
      toast.error('Không có dữ liệu bảng để xuất Excel');
      return;
    }

    setExporting(true);
    try {
      const response = await httpClient.post(
        '/db-intelligence/reasoning/exports/table',
        {
          title: 'Bảng dữ liệu từ V-AI Hub',
          columns: headerCells,
          rows: bodyRows,
        },
        { responseType: 'blob' },
      );
      triggerBlobDownload(
        response.data as Blob,
        'VAI_BangDuLieu.xlsx',
        response.headers['content-disposition'],
      );
      toast.success(`Đã tải xuống file Excel (${bodyRows.length} dòng)`);
    } catch {
      toast.error('Không thể xuất file Excel. Vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/70 px-3 py-1.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-content-secondary">
          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
          {totalRows > 0
            ? needsPagination
              ? `Hiển thị ${displayedStart}–${displayedEnd} / ${totalRows} dòng`
              : `Hiển thị đầy đủ ${totalRows}/${totalRows} dòng`
            : 'Bảng dữ liệu'}
        </span>
        <div className="flex items-center gap-1.5">
          {totalRows > INLINE_FULL_ROW_THRESHOLD && (
            <button
              type="button"
              onClick={() => {
                setShowAll((v) => !v);
                setPage(1);
              }}
              className="inline-flex items-center rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-medium text-content-primary transition hover:bg-background"
            >
              {showAll ? `Thu gọn (${TABLE_PAGE_SIZE} dòng/trang)` : `Xem tất cả (${totalRows} dòng)`}
            </button>
          )}
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportTable}
            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
          >
            <Download className="h-3 w-3" />
            {exporting ? 'Đang tạo Excel...' : `Tải Excel (${totalRows} dòng)`}
          </button>
        </div>
      </div>
      <div className={cn('overflow-x-auto', showAll && totalRows > INLINE_FULL_ROW_THRESHOLD && 'max-h-[520px] overflow-y-auto')}>
        <table ref={tableRef} className="!my-0 w-full">
          {theadEl}
          {tbodyEl ? <tbody>{visibleBodyRows}</tbody> : children}
        </table>
      </div>
      {needsPagination && totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border bg-background/50 px-3 py-1.5 text-[11px] text-content-secondary">
          <span>
            Trang {safePage} / {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-border bg-surface px-2 py-0.5 font-medium text-content-primary hover:bg-background disabled:opacity-40"
            >
              Trang trước
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-border bg-surface px-2 py-0.5 font-medium text-content-primary hover:bg-background disabled:opacity-40"
            >
              Trang sau
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export interface ChatMessageItemProps {
  message: ChatMessage;
  userFullName: string;
  agent?: AIAgent;
  onFeedback: (messageId: string, feedback: MessageFeedback) => void;
  onRegenerate: (messageId: string) => void;
}

export const ChatMessageItem: React.FC<ChatMessageItemProps> = ({
  message,
  userFullName,
  agent,
  onFeedback,
  onRegenerate,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedCodeBlock, setCopiedCodeBlock] = useState<string | null>(null);
  const [expandedCitations, setExpandedCitations] = useState(false);

  const isUser = message.role === 'user';

  const handleCopyContent = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    toast.success('Đã sao chép nội dung phản hồi');
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (isUser) {
    return (
      <div className="flex justify-end gap-3">
        <div className="max-w-[85%] space-y-2 sm:max-w-[75%]">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-1.5">
              {message.attachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-content-primary"
                >
                  <FileText className="h-3.5 w-3.5 text-primary" />
                  <span className="max-w-[180px] truncate font-medium">{att.name}</span>
                  <span className="text-[11px] text-content-secondary">
                    ({formatFileSize(att.size)})
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm whitespace-pre-wrap">
            {message.content}
          </div>

          <div className="text-right text-[11px] text-content-secondary">
            {formatDateTime(message.createdAt)}
          </div>
        </div>
        <Avatar name={userFullName} size="sm" className="mt-0.5 hidden sm:inline-flex" />
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary border border-primary/15">
        <DynamicIcon name={agent?.icon || 'Sparkles'} className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-content-primary">
            {agent?.name || 'Trợ lý V-AI'}
          </span>
          {message.modelCode && (
            <Badge variant="outline" className="text-[10px]">
              {message.modelCode}
            </Badge>
          )}
          {message.toolCallName && (
            <Badge variant="primary" className="text-[10px]">
              <Wrench className="h-2.5 w-2.5" />
              Tool: {message.toolCallName}
            </Badge>
          )}
          <span className="text-[11px] text-content-secondary">
            {formatDateTime(message.createdAt)}
          </span>
        </div>

        {message.isError ? (
          <div className="flex flex-col gap-2.5 rounded-lg border border-red-200 bg-red-50/50 p-3.5 text-sm dark:border-red-900/60 dark:bg-red-950/30">
            <div className="flex items-center gap-2 font-medium text-danger">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Không thể hoàn tất phản hồi</span>
            </div>
            <p className="text-xs text-content-secondary">
              {message.errorMessage || 'Đã xảy ra lỗi gián đoạn. Vui lòng bấm Thử lại.'}
            </p>
            <div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRegenerate(message.id)}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Thử lại phản hồi
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl rounded-tl-sm border border-border bg-surface p-4 shadow-card">
            {message.isStreaming && !message.content ? (
              <div className="flex items-center gap-2 py-1 text-xs text-content-secondary">
                <span className="inline-flex gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
                </span>
                <span>Đang phân tích ngữ cảnh & truy xuất tri thức nội bộ...</span>
              </div>
            ) : (
              <div className="vai-markdown text-sm text-content-primary">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    // PATCH-08 (VAI-SEC-008): Strict URL scheme allowlist + rel="noopener noreferrer" on AI Markdown links
                    a({ href, children }) {
                      const raw = (href ?? '').trim();
                      if (raw.startsWith(EXCEL_EXPORT_LINK_PREFIX)) {
                        const apiRelativePath = raw.replace(/^\/api(?=\/)/i, '');
                        return (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await httpClient.get(apiRelativePath, {
                                  responseType: 'blob',
                                });
                                triggerBlobDownload(
                                  res.data as Blob,
                                  'VAI_BaoCao.xlsx',
                                  res.headers['content-disposition'],
                                );
                                toast.success('Đã tải xuống file Excel (.xlsx)');
                              } catch {
                                toast.error('Liên kết tải Excel đã hết hạn hoặc không hợp lệ.');
                              }
                            }}
                            className="my-1 inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                            <span>{children}</span>
                            <Download className="h-3 w-3 shrink-0" />
                          </button>
                        );
                      }
                      const isSafe =
                        raw.startsWith('/') ||
                        /^https?:\/\//i.test(raw) ||
                        /^mailto:/i.test(raw);
                      if (!isSafe) {
                        return <span className="underline decoration-dotted">{children}</span>;
                      }
                      const isExternal = /^https?:\/\//i.test(raw);
                      return (
                        <a
                          href={raw}
                          target={isExternal ? '_blank' : undefined}
                          rel={isExternal ? 'noopener noreferrer' : undefined}
                          className="font-medium text-primary underline underline-offset-2 hover:opacity-80"
                        >
                          {children}
                        </a>
                      );
                    },
                    table({ children }) {
                      return <ExportableMarkdownTable>{children}</ExportableMarkdownTable>;
                    },
                    // PATCH-08 (VAI-SEC-008): Block untrusted remote tracking images from AI Markdown (verified HRM images render via AuthorizedDocumentImage)
                    img({ alt }) {
                      return (
                        <span className="inline-flex items-center rounded border border-border bg-background px-1.5 py-0.5 text-xs text-content-secondary">
                          [Hình ảnh ngoài bị chặn: {alt || 'image'}]
                        </span>
                      );
                    },
                    code({ className, children, ...props }) {
                      const rawCode = String(children).replace(/\n$/, '');
                      const isBlock = Boolean(className) || rawCode.includes('\n');
                      if (!isBlock) {
                        return (
                          <code
                            className="rounded bg-background px-1.5 py-0.5 font-mono text-xs text-primary"
                            {...props}
                          >
                            {children}
                          </code>
                        );
                      }

                      const lang = className?.replace('language-', '') || 'code';
                      return (
                        <div className="my-2.5 overflow-hidden rounded-md border border-border bg-slate-900 text-slate-100">
                          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-3 py-1.5 text-[11px] text-slate-400">
                            <span className="font-mono uppercase">{lang}</span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(rawCode);
                                setCopiedCodeBlock(rawCode);
                                window.setTimeout(() => setCopiedCodeBlock(null), 1500);
                              }}
                              className="inline-flex items-center gap-1 hover:text-white"
                            >
                              {copiedCodeBlock === rawCode ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-400" />
                                  <span>Đã chép</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Sao chép mã</span>
                                </>
                              )}
                            </button>
                          </div>
                          <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed">
                            <code>{rawCode}</code>
                          </pre>
                        </div>
                      );
                    },
                  }}
                >
                  {message.content}
                </ReactMarkdown>

                {message.isStreaming && (
                  <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-primary align-middle" />
                )}
              </div>
            )}

            {message.isStopped && (
              <div className="mt-2 text-xs italic text-warning">
                Đã dừng luồng phản hồi theo yêu cầu.
              </div>
            )}

            {message.citations && message.citations.length > 0 && !message.isStreaming && (
              <div className="mt-3.5 border-t border-border pt-3">
                {/* Original Verified Document Images referenced by Backend citations (no untrusted Markdown URLs) */}
                {(() => {
                  const uniqueImgCits = message.citations.filter(
                    (c, idx, arr) =>
                      Boolean(c.imageAssetId) &&
                      arr.findIndex((x) => x.imageAssetId === c.imageAssetId) === idx,
                  );
                  if (uniqueImgCits.length === 0) return null;
                  return (
                    <div className="mb-3 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-content-secondary">
                        Hình ảnh minh họa gốc từ tài liệu ({uniqueImgCits.length})
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {uniqueImgCits.slice(0, 4).map((cit) => (
                          <AuthorizedDocumentImage
                            key={`img-${cit.id}-${cit.imageAssetId}`}
                            imageAssetId={cit.imageAssetId!}
                            alt={cit.section || cit.documentTitle}
                            sectionTitle={cit.headingPath || cit.section}
                            documentTitle={cit.documentTitle}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Phase 08.1 Business Data API Citations (always visible & separated from Knowledge Docs) */}
                {(() => {
                  const bizCits = message.citations.filter(
                    (c) => c.citationType === 'BusinessApi' || c.citationType === 'ComputedResult',
                  );
                  if (bizCits.length === 0) return null;
                  return (
                    <div className="mb-3 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0E6481]">
                        Nguồn dữ liệu nghiệp vụ ({bizCits.length})
                      </p>
                      {bizCits.map((cit) => (
                        <div
                          key={`biz-${cit.id}`}
                          className="rounded-lg border border-[#0E6481]/30 bg-[#0E6481]/5 p-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-content-primary">
                              Nguồn: {cit.applicationName || cit.knowledgeBaseName} — {cit.toolName || cit.documentTitle}
                              {cit.toolVersion ? ` (v${cit.toolVersion})` : ''}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {cit.isMockData && <Badge variant="warning">MOCK DATA</Badge>}
                              <Badge variant="primary">
                                {cit.citationType === 'ComputedResult' ? 'Kết quả tính toán' : 'Business API'}
                              </Badge>
                            </div>
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-content-secondary">
                            {cit.dataPeriod && <span><strong>Kỳ dữ liệu:</strong> {cit.dataPeriod}</span>}
                            {cit.dataScopeLabel && <span><strong>Phạm vi:</strong> {cit.dataScopeLabel}</span>}
                            {cit.retrievedAt && (
                              <span>
                                <strong>Thời điểm truy xuất:</strong>{' '}
                                {new Date(cit.retrievedAt).toLocaleString('vi-VN')}
                              </span>
                            )}
                            {cit.dataFreshness && <span><strong>Độ mới:</strong> {cit.dataFreshness}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {(() => {
                  const docCits = message.citations.filter(
                    (c) => c.citationType !== 'BusinessApi' && c.citationType !== 'ComputedResult',
                  );
                  if (docCits.length === 0) return null;
                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => setExpandedCitations((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>
                          Nguồn tham chiếu Kho tri thức ({docCits.length}{' '}
                          {APP_CONFIG.useMockApi ? 'tài liệu mô phỏng' : 'nguồn đã xác minh'})
                        </span>
                      </button>

                      {expandedCitations && (
                        <div className="mt-2 space-y-2">
                          {docCits.map((cit) => (
                            <div
                              key={cit.id}
                              className="rounded-md border border-border bg-background/70 p-2.5 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-content-primary">
                                    {cit.documentTitle}
                                  </span>
                                  {cit.citationType && cit.citationType !== 'Text' && (
                                    <Badge variant="default">{cit.citationType}</Badge>
                                  )}
                                </div>
                                <Badge variant="primary" title="Điểm tương đồng vector (Cosine Similarity) — không phải độ chính xác hay mức độ tin cậy của câu trả lời">
                                  Tương đồng ngữ nghĩa: {Math.round(cit.relevanceScore * 100)}%
                                </Badge>
                              </div>
                              <div className="mt-0.5 text-[11px] font-medium text-primary">
                                {cit.knowledgeBaseName} • {cit.headingPath || cit.section}
                                {cit.rowRange ? ` • Dòng bảng: ${cit.rowRange}` : ''}
                              </div>
                              <p className="mt-1 text-content-secondary">“{cit.snippet}”</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {!message.isStreaming && !message.isError && (
          <div className="flex items-center gap-1">
            <Tooltip content="Sao chép phản hồi">
              <button
                type="button"
                onClick={handleCopyContent}
                className="rounded p-1.5 text-content-secondary hover:bg-surface hover:text-content-primary"
                aria-label="Sao chép phản hồi"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </Tooltip>

            <Tooltip content="Tạo lại phản hồi">
              <button
                type="button"
                onClick={() => onRegenerate(message.id)}
                className="rounded p-1.5 text-content-secondary hover:bg-surface hover:text-content-primary"
                aria-label="Tạo lại phản hồi"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </Tooltip>

            <Tooltip content="Hữu ích">
              <button
                type="button"
                onClick={() =>
                  onFeedback(message.id, message.feedback === 'like' ? null : 'like')
                }
                className={cn(
                  'rounded p-1.5 transition-colors hover:bg-surface',
                  message.feedback === 'like'
                    ? 'text-success'
                    : 'text-content-secondary hover:text-content-primary',
                )}
                aria-label="Đánh giá hữu ích"
              >
                <ThumbsUp className="h-3.5 w-3.5" />
              </button>
            </Tooltip>

            <Tooltip content="Chưa chính xác">
              <button
                type="button"
                onClick={() =>
                  onFeedback(message.id, message.feedback === 'dislike' ? null : 'dislike')
                }
                className={cn(
                  'rounded p-1.5 transition-colors hover:bg-surface',
                  message.feedback === 'dislike'
                    ? 'text-danger'
                    : 'text-content-secondary hover:text-content-primary',
                )}
                aria-label="Đánh giá chưa chính xác"
              >
                <ThumbsDown className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          </div>
        )}
      </div>
    </div>
  );
};
