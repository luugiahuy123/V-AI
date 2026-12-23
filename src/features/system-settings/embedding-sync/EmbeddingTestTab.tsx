import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Info, Sparkles } from 'lucide-react';
import { Badge, Button, Card, Textarea, Tooltip } from '@/components/ui';
import { ErrorState } from '@/components/common';
import {
  aiEmbeddingSyncService,
  type TestEmbeddingResponseDto,
} from '@/services/aiEmbeddingSyncService';
import { getKnowledgeErrorMessage } from '@/services/aiKnowledgeService';
import { toast } from '@/stores/toastStore';

const MAX_TEXT_LENGTH = 4000;
const SAMPLE_TEXT = 'Nhân viên làm thêm giờ ngoài ca làm việc';

export const EmbeddingTestTab: React.FC = () => {
  const [text, setText] = useState(SAMPLE_TEXT);
  const [result, setResult] = useState<TestEmbeddingResponseDto | null>(null);

  const testMutation = useMutation({
    mutationFn: () => aiEmbeddingSyncService.testEmbedding(text.trim()),
    onSuccess: (res) => {
      setResult(res);
      toast.success('Đã tạo vector thử nghiệm thành công.');
    },
    onError: (err) =>
      toast.error(getKnowledgeErrorMessage(err, 'Không thể tạo vector thử nghiệm.')),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || testMutation.isPending) return;
    testMutation.mutate();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs text-sky-900 dark:text-sky-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Thử nghiệm sử dụng dịch vụ chuyển văn bản thành vector nội bộ (Embedding local) và{' '}
          <strong>không lưu vector vào kho kiến thức chính thức</strong>. Không gọi AI Provider bên
          ngoài.
        </span>
      </div>

      <Card className="p-5">
        <form onSubmit={handleSubmit} className="space-y-3">
          <Textarea
            label="Văn bản tiếng Việt cần tạo vector *"
            rows={4}
            maxLength={MAX_TEXT_LENGTH}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Nhập câu hoặc đoạn kiến thức tiếng Việt..."
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-content-secondary tabular-nums">
              {text.length} / {MAX_TEXT_LENGTH} ký tự
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setText(SAMPLE_TEXT)}
              >
                Dùng câu mẫu
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!text.trim()}
                isLoading={testMutation.isPending}
                leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              >
                Tạo vector thử nghiệm
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {testMutation.isError && (
        <Card className="p-4">
          <ErrorState
            title="Thử nghiệm chuyển vector thất bại"
            message={getKnowledgeErrorMessage(testMutation.error)}
            onRetry={() => testMutation.mutate()}
          />
        </Card>
      )}

      {result && (
        <Card className="space-y-4 p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Tooltip
              content="Kết quả vector trả về trực tiếp từ dịch vụ Embedding BGE-M3 nội bộ."
              position="top"
            >
              <h3 className="text-sm font-semibold text-content-primary">Kết quả tạo Vector</h3>
            </Tooltip>
            <Badge variant={result.status === 'Failed' ? 'danger' : 'success'}>
              {result.status || 'Thành công'}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Model</div>
              <div className="mt-1 font-mono font-semibold text-content-primary">
                {result.model || '—'}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Phiên bản model</div>
              <div className="mt-1 font-mono text-content-primary">
                {result.modelVersion || '—'}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Số chiều vector</div>
              <div className="mt-1 font-bold tabular-nums text-primary">{result.dimension}</div>
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-3">
              <div className="text-content-secondary">Thời gian xử lý</div>
              <div className="mt-1 font-bold tabular-nums text-content-primary">
                {result.latencyMs} ms
              </div>
            </div>
          </div>

          {(result.sampleVectorPreview?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <div className="font-semibold text-content-secondary">
                Mẫu giá trị vector minh họa ({result.sampleVectorPreview!.length} phần tử đầu):
              </div>
              <pre className="overflow-x-auto rounded-xl border border-border bg-background/60 p-3 font-mono text-[11px] text-content-primary">
                [{result.sampleVectorPreview!.map((v) => v.toFixed(6)).join(', ')}, ...]
              </pre>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
