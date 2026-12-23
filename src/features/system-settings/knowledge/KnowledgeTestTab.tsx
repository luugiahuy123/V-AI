import React, { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bot,
  ChevronDown,
  ChevronUp,
  Copy,
  FlaskConical,
  Info,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, Card, Select, Textarea } from '@/components/ui';
import { ErrorState } from '@/components/common';
import { MarkdownContent } from '@/features/chat/components/MarkdownContent';
import { aiAgentsService } from '@/services/aiAgentsService';
import { aiSystemsDataSourcesService } from '@/services/aiSystemsDataSourcesService';
import {
  aiKnowledgeService,
  getKnowledgeErrorMessage,
  type KnowledgeDryRunResponseDto,
  type KnowledgeSandboxTestResponseDto,
  type MatchedKnowledgeItemDto,
} from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';
import { KnowledgePriorityBadge, KnowledgeTypeBadge, SourceEvidenceList } from './knowledgeUiHelpers';

export const KnowledgeTestTab: React.FC = () => {
  const [agentPublicId, setAgentPublicId] = useState('');
  const [systemPublicId, setSystemPublicId] = useState('all');
  const [question, setQuestion] = useState('');

  const [dryRunResult, setDryRunResult] = useState<KnowledgeDryRunResponseDto | null>(null);
  const [sandboxResult, setSandboxResult] = useState<KnowledgeSandboxTestResponseDto | null>(null);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

  const agentsQuery = useQuery({
    queryKey: ['ai-agents-all-for-test'],
    queryFn: () => aiAgentsService.getAllActiveAgentsForReorder(),
    staleTime: 30_000,
  });

  const systemsQuery = useQuery({
    queryKey: ['ai-systems-all'],
    queryFn: ({ signal }) => aiSystemsDataSourcesService.getAllActiveSystems(signal),
    staleTime: 30_000,
  });

  const agents = useMemo(() => agentsQuery.data ?? [], [agentsQuery.data]);
  const systems = useMemo(() => systemsQuery.data ?? [], [systemsQuery.data]);

  const effectiveAgentId = agentPublicId || agents[0]?.publicId || '';

  const agentOptions = useMemo(
    () => agents.map((a) => ({ value: a.publicId, label: `${a.name} (${a.code})` })),
    [agents],
  );

  const systemOptions = useMemo(
    () => [
      { value: 'all', label: 'Tất cả hệ thống theo cấu hình trợ lý' },
      ...systems.map((s) => ({ value: s.publicId, label: `${s.name} (${s.code})` })),
    ],
    [systems],
  );

  const dryRunMutation = useMutation({
    mutationFn: () =>
      aiKnowledgeService.runDryRunTest({
        agentPublicId: effectiveAgentId,
        systemPublicId: systemPublicId !== 'all' ? systemPublicId : null,
        question: question.trim(),
      }),
    onSuccess: (res) => {
      setDryRunResult(res);
      toast.success('Đã hoàn tất kiểm tra kiến thức (Dry-Run).');
    },
    onError: (err) => {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể chạy kiểm tra Dry-Run.'));
    },
  });

  const sandboxMutation = useMutation({
    mutationFn: () =>
      aiKnowledgeService.runSandboxTest({
        agentPublicId: effectiveAgentId,
        systemPublicId: systemPublicId !== 'all' ? systemPublicId : null,
        question: question.trim(),
      }),
    onSuccess: (res) => {
      setSandboxResult(res);
      toast.success('Đã nhận phản hồi thử nghiệm từ AI Sandbox.');
    },
    onError: (err) => {
      toast.error(getKnowledgeErrorMessage(err, 'Không thể chạy thử nghiệm Sandbox AI.'));
    },
  });

  const canSubmit =
    Boolean(effectiveAgentId) &&
    Boolean(question.trim()) &&
    !dryRunMutation.isPending &&
    !sandboxMutation.isPending;

  const handleCopyAnswer = async () => {
    if (!sandboxResult?.answer) return;
    try {
      await navigator.clipboard.writeText(sandboxResult.answer);
      toast.success('Đã sao chép câu trả lời thử nghiệm.');
    } catch {
      toast.error('Không thể sao chép câu trả lời.');
    }
  };

  const toggleItem = (id: string) => {
    setExpandedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderMatchedItems = (items: MatchedKnowledgeItemDto[] | null | undefined) => {
    if (!items || items.length === 0) {
      return (
        <p className="text-xs text-content-secondary">
          Không có kiến thức nào được chọn cho câu hỏi này.
        </p>
      );
    }

    return (
      <div className="space-y-2.5">
        {items.map((item) => {
          const isOpen = Boolean(expandedItems[item.knowledgePublicId]);
          return (
            <div
              key={item.knowledgePublicId}
              className="rounded-xl border border-border bg-surface p-3 text-xs"
            >
              <button
                type="button"
                onClick={() => toggleItem(item.knowledgePublicId)}
                className="flex w-full items-start justify-between gap-2 text-left"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="default" className="font-mono">
                      {item.knowledgeCode}
                    </Badge>
                    <KnowledgeTypeBadge value={item.knowledgeType} />
                    <KnowledgePriorityBadge value={item.priority} />
                    <Badge variant="outline">v{item.publishedVersionNumber}</Badge>
                    <Badge variant="primary" className="tabular-nums">
                      Điểm: {item.relevanceScore}
                    </Badge>
                  </div>
                  <div className="font-semibold text-content-primary whitespace-normal break-words">
                    {item.title}
                  </div>
                  {item.selectionReason && (
                    <div className="text-content-secondary">Lý do chọn: {item.selectionReason}</div>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 text-content-secondary">
                  <span className="tabular-nums">~{item.estimatedTokens} tokens</span>
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
              </button>

              {isOpen && (
                <div className="mt-3 space-y-2.5 border-t border-border pt-3">
                  {item.formattedPromptBlock && (
                    <div>
                      <div className="mb-1 font-semibold text-content-secondary">
                        Nội dung đưa vào ngữ cảnh AI:
                      </div>
                      <pre className="overflow-x-auto rounded-lg border border-border bg-background/70 p-2.5 font-mono text-xs text-content-primary whitespace-pre-wrap break-words">
                        {item.formattedPromptBlock}
                      </pre>
                    </div>
                  )}
                  <SourceEvidenceList items={item.sourceEvidence} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Lưu ý nghiệp vụ */}
      <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs text-sky-900 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="space-y-1">
          <p className="font-semibold">Phạm vi thử nghiệm kiến thức (Sandbox)</p>
          <p>
            Chế độ này chỉ thử nghiệm các kiến thức <strong>đã xuất bản</strong>, chưa truy vấn dữ
            liệu nghiệp vụ thực tế từ REST API hoặc SQL Server và <strong>không tạo lịch sử</strong>{' '}
            trong cuộc trò chuyện chính thức.
          </p>
        </div>
      </div>

      {/* Khu vực cấu hình */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Trợ lý AI *"
            options={agentOptions}
            value={effectiveAgentId}
            placeholder="Chọn trợ lý AI..."
            onChange={setAgentPublicId}
          />
          <Select
            label="Hệ thống nghiệp vụ (tùy chọn)"
            options={systemOptions}
            value={systemPublicId}
            onChange={setSystemPublicId}
          />
        </div>

        <Textarea
          label="Câu hỏi thử nghiệm bằng tiếng Việt *"
          rows={3}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="VD: Nhân viên làm thêm giờ ngày lễ được tính hệ số lương như thế nào?"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!canSubmit}
              isLoading={dryRunMutation.isPending}
              onClick={() => dryRunMutation.mutate()}
              leftIcon={<FlaskConical className="h-4 w-4" />}
            >
              Kiểm tra kiến thức (Dry-Run)
            </Button>
            <Badge variant="success">Không sử dụng token AI</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="warning">Có sử dụng token AI</Badge>
            <Button
              type="button"
              variant="primary"
              disabled={!canSubmit}
              isLoading={sandboxMutation.isPending}
              onClick={() => sandboxMutation.mutate()}
              leftIcon={<Sparkles className="h-4 w-4" />}
            >
              Thử nghiệm với AI (Sandbox)
            </Button>
          </div>
        </div>
      </Card>

      {/* Kết quả Dry-Run */}
      {dryRunMutation.isError && (
        <Card className="p-4">
          <ErrorState
            title="Kiểm tra Dry-Run thất bại"
            message={getKnowledgeErrorMessage(dryRunMutation.error)}
            onRetry={() => dryRunMutation.mutate()}
          />
        </Card>
      )}

      {dryRunResult && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-content-primary">
                Kết quả kiểm tra kiến thức (Dry-Run)
              </h3>
            </div>
            <Badge variant="success">Không sử dụng token AI</Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-xs text-content-secondary">Kiến thức ứng viên</div>
              <div className="mt-1 text-xl font-bold text-content-primary tabular-nums">
                {dryRunResult.totalCandidateCount}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-xs text-content-secondary">Kiến thức được chọn</div>
              <div className="mt-1 text-xl font-bold text-primary tabular-nums">
                {dryRunResult.selectedCount}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-xs text-content-secondary">Tổng số ký tự</div>
              <div className="mt-1 text-xl font-bold text-content-primary tabular-nums">
                {dryRunResult.totalEstimatedChars.toLocaleString('vi-VN')}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-xs text-content-secondary">Token ước tính</div>
              <div className="mt-1 text-xl font-bold text-content-primary tabular-nums">
                {dryRunResult.totalEstimatedTokens.toLocaleString('vi-VN')}
              </div>
            </div>
          </div>

          {dryRunResult.budgetTruncated && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Ngữ cảnh kiến thức vượt giới hạn ngân sách token của trợ lý và đã được cắt bớt tự
                động.
              </span>
            </div>
          )}

          {(dryRunResult.conflictNotes?.length ?? 0) > 0 && (
            <div className="space-y-1 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-800 dark:text-red-300">
              <div className="font-semibold">Cảnh báo xung đột kiến thức:</div>
              <ul className="list-disc pl-4">
                {dryRunResult.conflictNotes!.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-content-secondary">
              Danh sách kiến thức được chọn (nhấn để xem chi tiết)
            </h4>
            {renderMatchedItems(dryRunResult.selectedItems)}
          </div>
        </Card>
      )}

      {/* Kết quả Sandbox AI */}
      {sandboxMutation.isError && (
        <Card className="p-4">
          <ErrorState
            title="Thử nghiệm Sandbox AI thất bại"
            message={getKnowledgeErrorMessage(sandboxMutation.error)}
            onRetry={() => sandboxMutation.mutate()}
          />
        </Card>
      )}

      {sandboxResult && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-content-primary">
                Phản hồi từ AI (Sandbox)
              </h3>
              <Badge variant="warning">Có sử dụng token AI</Badge>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleCopyAnswer()}
                leftIcon={<Copy className="h-3.5 w-3.5" />}
              >
                Sao chép câu trả lời
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!canSubmit}
                isLoading={sandboxMutation.isPending}
                onClick={() => sandboxMutation.mutate()}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Thử lại
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-xs">
            <div className="rounded-lg border border-border bg-background/50 p-2.5">
              <div className="text-content-secondary">Model AI</div>
              <div className="mt-0.5 font-semibold text-content-primary whitespace-normal break-words">
                {sandboxResult.modelDisplayName || sandboxResult.modelCode || '—'}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/50 p-2.5">
              <div className="text-content-secondary">Token đầu vào</div>
              <div className="mt-0.5 font-bold text-content-primary tabular-nums">
                {sandboxResult.inputTokens?.toLocaleString('vi-VN') ?? '—'}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/50 p-2.5">
              <div className="text-content-secondary">Token đầu ra</div>
              <div className="mt-0.5 font-bold text-content-primary tabular-nums">
                {sandboxResult.outputTokens?.toLocaleString('vi-VN') ?? '—'}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/50 p-2.5">
              <div className="text-content-secondary">Tổng token</div>
              <div className="mt-0.5 font-bold text-primary tabular-nums">
                {sandboxResult.totalTokens?.toLocaleString('vi-VN') ?? '—'}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/50 p-2.5">
              <div className="text-content-secondary">Thời gian xử lý</div>
              <div className="mt-0.5 font-bold text-content-primary tabular-nums">
                {sandboxResult.durationMs.toLocaleString('vi-VN')} ms
              </div>
            </div>
          </div>

          {(sandboxResult.conflictNotes?.length ?? 0) > 0 && (
            <div className="space-y-1 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              <div className="font-semibold">Lưu ý xung đột:</div>
              <ul className="list-disc pl-4">
                {sandboxResult.conflictNotes!.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-border bg-background/40 p-4">
            {sandboxResult.answer ? (
              <MarkdownContent content={sandboxResult.answer} />
            ) : (
              <p className="text-xs text-content-secondary">AI không trả về nội dung.</p>
            )}
          </div>

          {(sandboxResult.usedKnowledgeItems?.length ?? 0) > 0 && (
            <div className="space-y-2">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-content-secondary">
                <Play className="h-3.5 w-3.5 text-primary" />
                Kiến thức được AI sử dụng ({sandboxResult.usedKnowledgeItems!.length})
              </h4>
              {renderMatchedItems(sandboxResult.usedKnowledgeItems)}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
