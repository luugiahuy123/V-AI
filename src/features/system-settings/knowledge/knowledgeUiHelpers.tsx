import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, FileCode2, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui';
import {
  DIFF_CLASSIFICATION_META,
  IMPORT_STATUS_META,
  KNOWLEDGE_PRIORITY_META,
  KNOWLEDGE_STATUS_META,
  KNOWLEDGE_TYPE_META,
  VERIFICATION_LEVEL_META,
  type KnowledgeSourceEvidenceDto,
} from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';

export const KnowledgeTypeBadge: React.FC<{ value?: string | null }> = ({ value }) => {
  const key = value || '';
  const meta = KNOWLEDGE_TYPE_META[key];
  return <Badge variant={meta?.variant ?? 'outline'}>{meta?.label ?? (key || '—')}</Badge>;
};

export const KnowledgePriorityBadge: React.FC<{ value?: string | null }> = ({ value }) => {
  const key = value || '';
  const meta = KNOWLEDGE_PRIORITY_META[key];
  return <Badge variant={meta?.variant ?? 'outline'}>{meta?.label ?? (key || '—')}</Badge>;
};

export const KnowledgeStatusBadge: React.FC<{
  value?: string | null;
  isDeleted?: boolean;
}> = ({ value, isDeleted }) => {
  if (isDeleted) return <Badge variant="danger">Đã xóa</Badge>;
  const key = value || '';
  const meta = KNOWLEDGE_STATUS_META[key];
  return <Badge variant={meta?.variant ?? 'outline'}>{meta?.label ?? (key || '—')}</Badge>;
};

export const VerificationBadge: React.FC<{
  value?: string | null;
  needsVerification?: boolean;
}> = ({ value, needsVerification }) => {
  const key = (value || '').trim();
  const isInferred = key.toLowerCase() === 'inferredneedsreview';
  if (isInferred || (needsVerification && !key)) {
    return (
      <Badge variant="warning" className="inline-flex items-center gap-1 font-medium">
        <AlertTriangle className="h-3 w-3 shrink-0" />
        <span>{isInferred ? 'Cần xác minh nghiệp vụ' : 'Cần xác minh'}</span>
      </Badge>
    );
  }
  const meta = VERIFICATION_LEVEL_META[key];
  return <Badge variant={meta?.variant ?? 'outline'}>{meta?.label ?? (key || 'Chưa rõ')}</Badge>;
};

export const DiffClassificationBadge: React.FC<{ value?: string | null }> = ({ value }) => {
  const key = value || '';
  const meta = DIFF_CLASSIFICATION_META[key];
  return <Badge variant={meta?.variant ?? 'outline'}>{meta?.label ?? (key || '—')}</Badge>;
};

export const ImportStatusBadge: React.FC<{ value?: string | null }> = ({ value }) => {
  const key = value || '';
  const meta = IMPORT_STATUS_META[key];
  return <Badge variant={meta?.variant ?? 'outline'}>{meta?.label ?? (key || '—')}</Badge>;
};

export function safeParseJsonEntries(raw?: string | null): Array<{ key: string; value: string }> | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item, idx) => {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          const key = String(rec.value ?? rec.code ?? rec.name ?? rec.key ?? `#${idx + 1}`);
          const value = String(rec.meaning ?? rec.label ?? rec.description ?? rec.type ?? JSON.stringify(rec));
          return { key, value };
        }
        return { key: `#${idx + 1}`, value: String(item) };
      });
    }
    if (parsed && typeof parsed === 'object') {
      return Object.entries(parsed as Record<string, unknown>).map(([k, v]) => ({
        key: k,
        value: typeof v === 'string' ? v : JSON.stringify(v),
      }));
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeJsonEntries(
  input: unknown,
): Array<{ key: string; value: string }> | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'string') return safeParseJsonEntries(input);
  if (Array.isArray(input)) {
    return input.map((item, idx) => {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const key = String(rec.value ?? rec.code ?? rec.name ?? rec.key ?? `#${idx + 1}`);
        const value = String(
          rec.meaning ?? rec.label ?? rec.description ?? rec.type ?? JSON.stringify(rec),
        );
        return { key, value };
      }
      return { key: `#${idx + 1}`, value: String(item) };
    });
  }
  if (typeof input === 'object') {
    return Object.entries(input as Record<string, unknown>).map(([k, v]) => ({
      key: k,
      value: typeof v === 'string' ? v : JSON.stringify(v),
    }));
  }
  return null;
}

export const JsonMappingView: React.FC<{
  raw?: string | null;
  data?: unknown;
  emptyText?: string;
}> = ({ raw, data, emptyText = 'Không có dữ liệu mapping.' }) => {
  const source = data !== undefined && data !== null ? data : raw;
  if (
    source === null ||
    source === undefined ||
    (typeof source === 'string' && !source.trim())
  ) {
    return <span className="text-xs text-content-secondary">{emptyText}</span>;
  }
  const entries = normalizeJsonEntries(source);
  if (!entries || entries.length === 0) {
    const fallbackText = typeof source === 'string' ? source : JSON.stringify(source, null, 2);
    return (
      <pre className="overflow-x-auto rounded-lg border border-border bg-background/60 p-2 font-mono text-xs text-content-primary whitespace-pre-wrap break-words">
        {fallbackText}
      </pre>
    );
  }
  return (
    <div className="space-y-1">
      {entries.map((entry, idx) => (
        <div
          key={`${entry.key}-${idx}`}
          className="flex flex-wrap items-baseline gap-1.5 rounded-md border border-border/70 bg-background/50 px-2 py-1 text-xs"
        >
          <code className="font-mono font-semibold text-primary">{entry.key}</code>
          <span className="text-content-secondary">→</span>
          <span className="text-content-primary whitespace-normal break-words">{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

export const SqlCodeViewer: React.FC<{
  code: string;
  label?: string;
}> = ({ code, label = 'SQL Template' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success('Đã sao chép mã SQL.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Không thể sao chép mã SQL.');
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-slate-950 text-slate-100 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3 py-2 text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wide text-slate-400">
          <FileCode2 className="h-3.5 w-3.5 text-sky-400" />
          {label}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void handleCopy()}
          className="h-7 px-2 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
          leftIcon={
            copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />
          }
        >
          {copied ? 'Đã sao chép' : 'Sao chép'}
        </Button>
      </div>
      <div className="overflow-x-auto p-3.5">
        <pre className="m-0 font-mono text-xs leading-relaxed text-sky-100 whitespace-pre">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
};

export const SourceEvidenceList: React.FC<{
  items?: KnowledgeSourceEvidenceDto[] | null;
  emptyText?: string;
}> = ({ items, emptyText = 'Chưa có bằng chứng mã nguồn đính kèm.' }) => {
  if (!items || items.length === 0) {
    return <p className="text-xs text-content-secondary">{emptyText}</p>;
  }
  return (
    <div className="space-y-2">
      {items.map((ev, idx) => (
        <div
          key={`${ev.filePath ?? 'ev'}-${idx}`}
          className="rounded-lg border border-border bg-background/60 p-2.5 text-xs space-y-1"
        >
          <div className="flex flex-wrap items-center gap-2">
            <code className="font-mono font-medium text-primary break-all">
              {ev.filePath || 'Không rõ tệp'}
            </code>
            {ev.lineRange && (
              <Badge variant="outline" className="font-mono text-[10px]">
                Dòng {ev.lineRange}
              </Badge>
            )}
            {ev.symbol && (
              <Badge variant="default" className="font-mono text-[10px]">
                {ev.symbol}
              </Badge>
            )}
          </div>
          {ev.excerptSummary && (
            <p className="text-content-secondary whitespace-normal break-words">
              {ev.excerptSummary}
            </p>
          )}
        </div>
      ))}
    </div>
  );
};

export const StringListEditor: React.FC<{
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  hint?: string;
}> = ({ label, values, onChange, placeholder = 'Nhập nội dung rồi nhấn Thêm...', hint }) => {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!values.includes(trimmed)) {
      onChange([...values, trimmed]);
    }
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <div className="text-xs font-medium text-content-primary">{label}</div>
      <div className="flex gap-2">
        <Input
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          className="flex-1"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAdd}
          leftIcon={<Plus className="h-3.5 w-3.5" />}
        >
          Thêm
        </Button>
      </div>
      {hint && <p className="text-[11px] text-content-secondary">{hint}</p>}
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs text-content-primary"
            >
              <span className="whitespace-normal break-words">{item}</span>
              <button
                type="button"
                onClick={() => onChange(values.filter((_, i) => i !== idx))}
                className="rounded p-0.5 text-content-secondary hover:text-danger"
                aria-label={`Xóa ${item}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
