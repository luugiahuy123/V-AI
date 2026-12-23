import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Cpu,
  Paperclip,
  Send,
  Square,
  X,
} from 'lucide-react';
import { Button, Checkbox, Tooltip } from '@/components/ui';
import { APP_CONFIG } from '@/lib/config';
import { toast } from '@/stores/toastStore';
import { formatFileSize } from '@/utils/format';
import type {
  AIAgent,
  AttachmentFileType,
  ChatAttachment,
  KnowledgeBase,
  ModelSelectorOption,
} from '@/types';

const ALLOWED_EXTENSIONS: Record<string, AttachmentFileType> = {
  pdf: 'PDF',
  docx: 'DOCX',
  xlsx: 'XLSX',
  txt: 'TXT',
  png: 'PNG',
  jpg: 'JPG',
  jpeg: 'JPG',
};

export interface ChatComposerProps {
  agents: AIAgent[];
  models: ModelSelectorOption[];
  knowledgeBases: KnowledgeBase[];
  selectedAgentId: string;
  selectedModelCode: string;
  selectedKnowledgeBaseIds: string[];
  isStreaming: boolean;
  onSelectAgent: (agentId: string) => void;
  onSelectModel: (modelCode: string) => void;
  onChangeKnowledgeBases: (kbIds: string[]) => void;
  onSend: (content: string, attachments: ChatAttachment[]) => void;
  onStop: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  agents,
  models,
  knowledgeBases,
  selectedAgentId,
  selectedModelCode,
  selectedKnowledgeBaseIds,
  isStreaming,
  onSelectAgent,
  onSelectModel,
  onChangeKnowledgeBases,
  onSend,
  onStop,
}) => {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [kbPopoverOpen, setKbPopoverOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const kbPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (kbPopoverRef.current && !kbPopoverRef.current.contains(e.target as Node)) {
        setKbPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validAttachments: ChatAttachment[] = [];
    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const mappedType = ALLOWED_EXTENSIONS[ext];
      if (!mappedType) {
        toast.warning(
          'Định dạng tệp không hỗ trợ',
          `Chỉ hỗ trợ PDF, DOCX, XLSX, TXT, PNG và JPG (${file.name}).`,
        );
        continue;
      }
      validAttachments.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        size: file.size,
        fileType: mappedType,
      });
    }

    if (validAttachments.length > 0) {
      setAttachments((prev) => [...prev, ...validAttachments]);
      toast.info(
        'Đã đính kèm tài liệu (Mô phỏng UI)',
        'Tệp chỉ được xử lý hiển thị cục bộ, không gửi ra bên ngoài.',
      );
    }

    e.target.value = '';
  };

  const handleSubmit = () => {
    if (isStreaming) return;
    if (!text.trim() && attachments.length === 0) return;

    onSend(text, attachments);
    setText('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const toggleKnowledgeBase = (id: string) => {
    if (selectedKnowledgeBaseIds.includes(id)) {
      onChangeKnowledgeBases(selectedKnowledgeBaseIds.filter((item) => item !== id));
    } else {
      onChangeKnowledgeBases([...selectedKnowledgeBaseIds, id]);
    }
  };

  return (
    <div className="border-t border-border bg-surface/95 px-3.5 py-3 backdrop-blur sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-xl border border-border bg-surface p-2.5 shadow-card transition-colors focus-within:border-primary">
          {attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5 border-b border-border pb-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary-light px-2.5 py-1 text-xs font-medium text-primary"
                >
                  <span className="rounded bg-primary px-1 py-0.2 text-[10px] text-white">
                    {att.fileType}
                  </span>
                  <span className="max-w-[160px] truncate">{att.name}</span>
                  <span className="text-[10px] opacity-80">({formatFileSize(att.size)})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                    }
                    className="hover:opacity-75"
                    aria-label={`Gỡ tệp ${att.name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Nhập câu hỏi hoặc yêu cầu công việc... (Enter để gửi, Shift + Enter để xuống dòng)"
            className="max-h-[180px] min-h-[42px] w-full resize-none bg-transparent px-1.5 py-1 text-sm text-content-primary placeholder:text-content-secondary/75 focus:outline-none"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.xlsx,.txt,.png,.jpg,.jpeg"
                onChange={handleFilePick}
                className="hidden"
              />
              <Tooltip
                content={
                  APP_CONFIG.useMockApi
                    ? 'Đính kèm tài liệu (PDF, DOCX, XLSX, TXT, PNG, JPG)'
                    : 'Đính kèm tệp gửi lên Cloud AI sẽ được triển khai ở Phase 06 (RAG)'
                }
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (!APP_CONFIG.useMockApi) {
                      toast.info(
                        'Chưa hỗ trợ đính kèm tệp ở Phase 05',
                        'Chính sách bảo mật Cloud AI tạm chặn gửi tệp đính kèm trước khi triển khai RAG nội bộ ở Phase 06.',
                      );
                      return;
                    }
                    fileInputRef.current?.click();
                  }}
                  leftIcon={<Paperclip className="h-3.5 w-3.5" />}
                >
                  Đính kèm
                </Button>
              </Tooltip>

              {/* Agent Selector */}
              <div className="inline-flex items-center gap-1 rounded-md border border-border bg-background/60 px-2 py-1 text-xs">
                <Bot className="h-3.5 w-3.5 text-primary" />
                <select
                  aria-label="Chọn trợ lý AI"
                  value={selectedAgentId}
                  onChange={(e) => onSelectAgent(e.target.value)}
                  className="max-w-[140px] bg-transparent font-medium text-content-primary focus:outline-none"
                >
                  {agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Model Selector */}
              <div className="hidden items-center gap-1 rounded-md border border-border bg-background/60 px-2 py-1 text-xs sm:inline-flex">
                <Cpu className="h-3.5 w-3.5 text-content-secondary" />
                <select
                  aria-label="Chọn mô hình trong khung chat"
                  value={selectedModelCode}
                  onChange={(e) => onSelectModel(e.target.value)}
                  className="max-w-[155px] bg-transparent font-medium text-content-primary focus:outline-none"
                >
                  {models.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Knowledge Base Picker */}
              <div ref={kbPopoverRef} className="relative">
                <Button
                  type="button"
                  variant={selectedKnowledgeBaseIds.length > 0 ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={() => setKbPopoverOpen((prev) => !prev)}
                  leftIcon={<BookOpen className="h-3.5 w-3.5" />}
                >
                  Tri thức ({selectedKnowledgeBaseIds.length})
                </Button>

                {kbPopoverOpen && (
                  <div className="absolute bottom-full left-0 z-40 mb-2 w-72 rounded-lg border border-border bg-surface p-3 shadow-popover">
                    <div className="mb-2 text-xs font-semibold text-content-primary">
                      Chọn nguồn Kho tri thức (RAG)
                    </div>
                    <div className="max-h-48 space-y-2 overflow-y-auto">
                      {knowledgeBases.map((kb) => (
                        <Checkbox
                          key={kb.id}
                          checked={selectedKnowledgeBaseIds.includes(kb.id)}
                          onChange={() => toggleKnowledgeBase(kb.id)}
                          label={kb.name}
                          description={kb.department}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isStreaming ? (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={onStop}
                  leftIcon={<Square className="h-3.5 w-3.5 fill-current" />}
                >
                  Dừng phản hồi
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!text.trim() && attachments.length === 0}
                  onClick={handleSubmit}
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                >
                  Gửi
                </Button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-1.5 text-center text-[11px] text-content-secondary">
          {APP_CONFIG.useMockApi
            ? 'V-AI (Môi trường mô phỏng Phase 01) — Vui lòng đối chiếu các quyết định nghiệp vụ quan trọng với tài liệu gốc.'
            : 'V-AI Cloud (OpenAI) — Không nhập dữ liệu mật, mật khẩu hoặc API Key. Vui lòng đối chiếu các quyết định nghiệp vụ quan trọng với tài liệu gốc.'}
        </p>
      </div>
    </div>
  );
};
