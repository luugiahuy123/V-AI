import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Checkbox,
  DropdownMenu,
  Input,
  Modal,
  Select,
  Switch,
} from '@/components/ui';
import {
  ConfirmDialog,
  DataTable,
  ErrorState,
  FilterBar,
  PageHeader,
  SearchInput,
  type DataTableColumn,
} from '@/components/common';
import { aiManagementService } from '@/services/aiManagementService';
import { APP_CONFIG } from '@/lib/config';
import { toast } from '@/stores/toastStore';
import { formatCurrency, formatNumber } from '@/utils/format';
import type { AIModel } from '@/types';

export const AdminModelsPage: React.FC = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AIModel | null>(null);
  const [deleting, setDeleting] = useState<AIModel | null>(null);

  const [formState, setFormState] = useState({
    modelName: '',
    modelCode: '',
    provider: 'Google Gemini',
    providerCode: 'GOOGLE_GEMINI',
    contextWindow: 128000,
    maxOutputTokens: 8192,
    inputPrice: 10,
    outputPrice: 30,
    currency: 'VND' as 'VND' | 'USD',
    temperature: 0.3,
    supportsStreaming: true,
    supportsTools: true,
    supportsVision: true,
    supportsEmbedding: false,
    enabled: true,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-models', search, providerFilter],
    queryFn: () =>
      aiManagementService.getModels({
        search,
        providerCode: providerFilter,
      }),
  });

  const openModal = (model: AIModel | null) => {
    setEditing(model);
    if (model) {
      setFormState({
        modelName: model.modelName,
        modelCode: model.modelCode,
        provider: model.provider,
        providerCode: model.providerCode,
        contextWindow: model.contextWindow,
        maxOutputTokens: model.maxOutputTokens,
        inputPrice: model.inputPrice,
        outputPrice: model.outputPrice,
        currency: model.currency,
        temperature: model.temperature,
        supportsStreaming: model.supportsStreaming,
        supportsTools: model.supportsTools,
        supportsVision: model.supportsVision,
        supportsEmbedding: model.supportsEmbedding,
        enabled: model.enabled,
      });
    } else {
      setFormState({
        modelName: '',
        modelCode: '',
        provider: 'Google Gemini',
        providerCode: 'GOOGLE_GEMINI',
        contextWindow: 128000,
        maxOutputTokens: 8192,
        inputPrice: 8,
        outputPrice: 24,
        currency: 'VND',
        temperature: 0.3,
        supportsStreaming: true,
        supportsTools: true,
        supportsVision: false,
        supportsEmbedding: false,
        enabled: true,
      });
    }
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      aiManagementService.saveModel({
        id: editing?.id,
        ...formState,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-models'] });
      toast.success(editing ? 'Đã cập nhật AI Model' : 'Đã thêm mới AI Model');
      setModalOpen(false);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (m: AIModel) =>
      aiManagementService.saveModel({ id: m.id, enabled: !m.enabled }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-models'] });
      toast.success('Đã cập nhật trạng thái Model');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => aiManagementService.deleteModel(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-models'] });
      toast.success('Đã xóa AI Model');
      setDeleting(null);
    },
  });

  const columns: DataTableColumn<AIModel>[] = [
    {
      key: 'model',
      header: 'Model',
      render: (row) => (
        <div>
          <div className="font-semibold text-content-primary">{row.modelName}</div>
          <div className="font-mono text-xs text-content-secondary">{row.modelCode}</div>
        </div>
      ),
    },
    {
      key: 'provider',
      header: 'Provider',
      render: (row) => <Badge variant="outline">{row.provider}</Badge>,
    },
    {
      key: 'limits',
      header: 'Context / Max Output',
      render: (row) => (
        <div className="text-xs">
          <div>{formatNumber(row.contextWindow)} ctx</div>
          <div className="text-content-secondary">{formatNumber(row.maxOutputTokens)} out</div>
        </div>
      ),
    },
    {
      key: 'pricing',
      header: APP_CONFIG.useMockApi ? 'Định mức mô phỏng (/1K)' : 'Đơn giá (/1M tokens)',
      render: (row) => (
        <div className="text-xs">
          <div>In: {formatCurrency(row.inputPrice, row.currency)}</div>
          <div className="text-content-secondary">
            Out: {formatCurrency(row.outputPrice, row.currency)}
          </div>
        </div>
      ),
    },
    {
      key: 'capabilities',
      header: 'Khả năng hỗ trợ',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.supportsStreaming && <Badge variant="primary">Stream</Badge>}
          {row.supportsTools && <Badge variant="success">Tools</Badge>}
          {row.supportsVision && <Badge variant="default">Vision</Badge>}
          {row.supportsEmbedding && <Badge variant="warning">Embed</Badge>}
        </div>
      ),
    },
    {
      key: 'enabled',
      header: 'Kích hoạt',
      render: (row) => (
        <Switch checked={row.enabled} onCheckedChange={() => toggleMutation.mutate(row)} />
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      className: 'text-right',
      render: (row) => (
        <div className="flex justify-end">
          <DropdownMenu
            items={[
              {
                key: 'edit',
                label: 'Chỉnh sửa tham số',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => openModal(row),
              },
              {
                key: 'delete',
                label: 'Xóa Model',
                icon: <Trash2 className="h-4 w-4" />,
                danger: true,
                onClick: () => setDeleting(row),
              },
            ]}
            trigger={
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            }
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý AI Models"
        subtitle="Quản lý danh mục cấu hình mô hình, cửa sổ ngữ cảnh, khả năng gọi công cụ và định mức quy đổi nội bộ."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => openModal(null)}>
            Thêm mới Model
          </Button>
        }
      />

      <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs text-content-secondary">
        <Info className="h-4 w-4 shrink-0 text-primary" />
        <span>
          {APP_CONFIG.useMockApi ? (
            <>
              Lưu ý: Các cột Input Price / Output Price là <strong>định mức quy đổi mô phỏng nội bộ</strong> phục vụ hạch toán hạn mức ngân sách thử nghiệm, không phải bảng giá niêm yết thực tế của nhà cung cấp.
            </>
          ) : (
            <>
              Lưu ý: Các cột Input Price / Output Price là <strong>đơn giá theo 1M tokens (USD)</strong> dùng để tính chi phí API ước tính và kiểm soát ngân sách. Mọi thay đổi đơn giá được lưu vết phiên bản trong hệ thống.
            </>
          )}
        </span>
      </div>

      <FilterBar
        onReset={() => {
          setSearch('');
          setProviderFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Tìm theo tên hoặc mã cấu hình Model..."
          className="w-full sm:w-80"
        />
        <div className="w-full sm:w-52">
          <Select
            value={providerFilter}
            onChange={setProviderFilter}
            options={[
              { value: 'all', label: 'Tất cả Providers' },
              { value: 'GOOGLE_GEMINI', label: 'Google Gemini' },
              { value: 'OPENAI', label: 'OpenAI' },
              { value: 'ANTHROPIC_CLAUDE', label: 'Anthropic Claude' },
            ]}
          />
        </div>
      </FilterBar>

      {isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => refetch()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          rowKey={(r) => r.id}
          isLoading={isLoading}
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Chỉnh sửa: ${editing.modelName}` : 'Thêm cấu hình AI Model'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={!formState.modelName.trim() || !formState.modelCode.trim()}
              isLoading={saveMutation.isPending}
            >
              Lưu Model
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Model Name"
            required
            value={formState.modelName}
            onChange={(e) => setFormState((s) => ({ ...s, modelName: e.target.value }))}
          />
          <Input
            label="Model Code (Cấu hình nội bộ)"
            required
            value={formState.modelCode}
            onChange={(e) => setFormState((s) => ({ ...s, modelCode: e.target.value }))}
          />
          <Select
            label="Provider"
            value={formState.providerCode}
            onChange={(code) => {
              const labelMap: Record<string, string> = {
                GOOGLE_GEMINI: 'Google Gemini',
                OPENAI: 'OpenAI',
                ANTHROPIC_CLAUDE: 'Anthropic Claude',
                CUSTOM_ONPREM: 'Custom AI Provider',
              };
              setFormState((s) => ({
                ...s,
                providerCode: code,
                provider: labelMap[code] || code,
              }));
            }}
            options={[
              { value: 'GOOGLE_GEMINI', label: 'Google Gemini' },
              { value: 'OPENAI', label: 'OpenAI' },
              { value: 'ANTHROPIC_CLAUDE', label: 'Anthropic Claude' },
              { value: 'CUSTOM_ONPREM', label: 'Custom AI Provider' },
            ]}
          />
          <Select
            label="Đơn vị tiền tệ (Currency)"
            value={formState.currency}
            onChange={(val) => setFormState((s) => ({ ...s, currency: val as 'VND' | 'USD' }))}
            options={[
              { value: 'VND', label: 'VND (Đồng Việt Nam)' },
              { value: 'USD', label: 'USD (Đô la Mỹ)' },
            ]}
          />
          <Input
            label="Context Window (Tokens)"
            type="number"
            value={formState.contextWindow}
            onChange={(e) =>
              setFormState((s) => ({ ...s, contextWindow: Number(e.target.value) }))
            }
          />
          <Input
            label="Max Output Tokens"
            type="number"
            value={formState.maxOutputTokens}
            onChange={(e) =>
              setFormState((s) => ({ ...s, maxOutputTokens: Number(e.target.value) }))
            }
          />
          <Input
            label={APP_CONFIG.useMockApi ? 'Định mức Input mô phỏng (/1K tokens)' : 'Đơn giá Input (USD / 1M tokens)'}
            type="number"
            step="0.001"
            value={formState.inputPrice}
            onChange={(e) => setFormState((s) => ({ ...s, inputPrice: Number(e.target.value) }))}
          />
          <Input
            label={APP_CONFIG.useMockApi ? 'Định mức Output mô phỏng (/1K tokens)' : 'Đơn giá Output (USD / 1M tokens)'}
            type="number"
            step="0.001"
            value={formState.outputPrice}
            onChange={(e) => setFormState((s) => ({ ...s, outputPrice: Number(e.target.value) }))}
          />
          <Input
            label="Temperature (0.0 - 1.0)"
            type="number"
            step="0.1"
            min="0"
            max="1"
            value={formState.temperature}
            onChange={(e) => setFormState((s) => ({ ...s, temperature: Number(e.target.value) }))}
          />

          <div className="flex items-center pt-5">
            <Switch
              checked={formState.enabled}
              onCheckedChange={(v) => setFormState((s) => ({ ...s, enabled: v }))}
              label="Bật sử dụng Model"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-background/60 p-3 sm:col-span-2 sm:grid-cols-4">
            <Checkbox
              checked={formState.supportsStreaming}
              onChange={(e) =>
                setFormState((s) => ({ ...s, supportsStreaming: e.target.checked }))
              }
              label="Streaming"
            />
            <Checkbox
              checked={formState.supportsTools}
              onChange={(e) => setFormState((s) => ({ ...s, supportsTools: e.target.checked }))}
              label="Function Tools"
            />
            <Checkbox
              checked={formState.supportsVision}
              onChange={(e) => setFormState((s) => ({ ...s, supportsVision: e.target.checked }))}
              label="Vision"
            />
            <Checkbox
              checked={formState.supportsEmbedding}
              onChange={(e) =>
                setFormState((s) => ({ ...s, supportsEmbedding: e.target.checked }))
              }
              label="Embedding"
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Xóa cấu hình AI Model"
        description={`Xác nhận xóa mô hình "${deleting?.modelName ?? ''}"?`}
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
};
