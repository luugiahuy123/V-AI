import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BookOpen,
  Coins,
  FileCode2,
  History,
  Info,
  MessageSquareText,
  Play,
  Shield,
  Sliders,
  Wrench,
} from 'lucide-react';
import { Badge, Button, Drawer, Input, Select, Textarea } from '@/components/ui';
import { StatusBadge } from '@/components/common';
import {
  agentEnterpriseService,
  type PlaygroundRunResponse,
  type ResolvedAgentRuntimePreview,
} from '@/services/agentEnterpriseService';
import { knowledgeService } from '@/services/knowledgeService';
import { gatewayService } from '@/services/gatewayService';
import { governanceService } from '@/services/governanceService';
import { aiManagementService } from '@/services/aiManagementService';
import { toast } from '@/stores/toastStore';
import { formatCurrencyVnd, formatDateTime } from '@/utils/format';
import { APP_CONFIG } from '@/lib/config';
import type { AIAgent } from '@/types';

interface AgentDetailEnterpriseDrawerProps {
  agent: AIAgent | null;
  onClose: () => void;
}

const TABS = [
  { id: 'overview', label: '1. Tổng quan', icon: Info },
  { id: 'ai_config', label: '2. Cấu hình AI', icon: Sliders },
  { id: 'prompt', label: '3. System Prompt', icon: FileCode2 },
  { id: 'kb', label: '4. Kho tri thức', icon: BookOpen },
  { id: 'permissions', label: '5. Phân quyền', icon: Shield },
  { id: 'suggestions', label: '6. Câu hỏi gợi ý', icon: MessageSquareText },
  { id: 'budget', label: '7. Ngân sách', icon: Coins },
  { id: 'tools', label: '8. API Tools', icon: Wrench },
  { id: 'playground', label: '9. Kiểm thử', icon: Play },
  { id: 'analytics', label: '10. Thống kê', icon: Activity },
  { id: 'history', label: '11. Lịch sử thay đổi', icon: History },
] as const;

type TabId = (typeof TABS)[number]['id'];

export const AgentDetailEnterpriseDrawer: React.FC<AgentDetailEnterpriseDrawerProps> = ({
  agent,
  onClose,
}) => {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  // Local editable form states
  const [modelMode, setModelMode] = useState('AutoDefault');
  const [defaultModel, setDefaultModel] = useState('auto');
  const [category, setCategory] = useState('GENERAL');
  const [enableRag, setEnableRag] = useState(true);
  const [requireKb, setRequireKb] = useState(false);
  const [allowGeneral, setAllowGeneral] = useState(true);
  const [allowUserKb, setAllowUserKb] = useState(true);
  const [maxOutTokens, setMaxOutTokens] = useState('');
  const [maxHistory, setMaxHistory] = useState('');
  const [topK, setTopK] = useState('');

  // Prompt draft
  const [newPromptText, setNewPromptText] = useState('');
  const [changeSummary, setChangeSummary] = useState('');

  // Suggestions
  const [suggestionsText, setSuggestionsText] = useState('');

  // Budget
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [dailyLimit, setDailyLimit] = useState('');

  // Permissions
  const [visibilityScope, setVisibilityScope] = useState('RoleBased');
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  // Phase 08.1 Agent API Tools mapping
  const [agentEnableTools, setAgentEnableTools] = useState(false);
  const [selectedToolIds, setSelectedToolIds] = useState<string[]>([]);

  // Playground (Zero OpenAI calls unless user explicitly invokes resolve/run!)
  const [pgPromptVersionId, setPgPromptVersionId] = useState<string>('');
  const [pgModelCode, setPgModelCode] = useState<string>('');
  const [pgPreview, setPgPreview] = useState<ResolvedAgentRuntimePreview | null>(null);
  const [pgTestMessage, setPgTestMessage] = useState<string>('');
  const [pgRunResult, setPgRunResult] = useState<PlaygroundRunResponse | null>(null);

  const agentId = agent?.id ?? '';
  const enabled = Boolean(agentId) && !APP_CONFIG.useMockApi;

  const { data: config, refetch: refetchConfig } = useQuery({
    queryKey: ['agent-enterprise-config', agentId],
    queryFn: () => agentEnterpriseService.getConfiguration(agentId),
    enabled,
  });

  const { data: promptVersions = [], refetch: refetchPrompts } = useQuery({
    queryKey: ['agent-prompt-versions', agentId],
    queryFn: () => agentEnterpriseService.getPromptVersions(agentId),
    enabled: enabled && (activeTab === 'prompt' || activeTab === 'playground' || activeTab === 'history'),
  });

  const { data: kbBindings = [], refetch: refetchKbs } = useQuery({
    queryKey: ['agent-kb-bindings', agentId],
    queryFn: () => agentEnterpriseService.getKnowledgeBases(agentId),
    enabled: enabled && (activeTab === 'kb' || activeTab === 'overview'),
  });

  const { data: allKbsData } = useQuery({
    queryKey: ['all-kbs-for-agent'],
    queryFn: () => knowledgeService.getKnowledgeBases({ pageSize: 50 }),
    enabled: enabled && activeTab === 'kb',
  });

  const { data: perms, refetch: refetchPerms } = useQuery({
    queryKey: ['agent-permissions', agentId],
    queryFn: () => agentEnterpriseService.getPermissions(agentId),
    enabled: enabled && activeTab === 'permissions',
  });

  const { data: agentToolsMapping, refetch: refetchAgentTools } = useQuery({
    queryKey: ['agent-tools-mapping', agentId],
    queryFn: () => gatewayService.getAgentTools(agentId),
    enabled: enabled && activeTab === 'tools',
  });

  const { data: allGatewayTools } = useQuery({
    queryKey: ['all-gateway-tools-for-agent'],
    queryFn: () => gatewayService.getApiTools({ pageSize: 100 }),
    enabled: enabled && activeTab === 'tools',
  });

  useEffect(() => {
    if (agentToolsMapping) {
      setAgentEnableTools(agentToolsMapping.enableTools);
      setSelectedToolIds(agentToolsMapping.tools.map((t) => t.toolId));
    }
  }, [agentToolsMapping]);

  const saveAgentToolsMutation = useMutation({
    mutationFn: () =>
      gatewayService.updateAgentTools(agentId, {
        enableTools: agentEnableTools,
        tools: selectedToolIds.map((toolId, idx) => ({
          toolId,
          priority: (idx + 1) * 10,
          maxCallsPerTurn: 3,
        })),
      }),
    onSuccess: () => {
      refetchAgentTools();
      qc.invalidateQueries({ queryKey: ['admin-agents'] });
      toast.success('Đã lưu cấu hình API Tools cho Agent');
    },
    onError: (e: unknown) => toast.error('Không thể lưu API Tools', e instanceof Error ? e.message : 'Vui lòng thử lại.'),
  });

  const { data: allRoles = [] } = useQuery({
    queryKey: ['roles-for-agent-perms'],
    queryFn: () => governanceService.getRoles(),
    enabled: enabled && activeTab === 'permissions',
  });

  const { data: modelOptions = [] } = useQuery({
    queryKey: ['models-for-agent-cfg'],
    queryFn: () => aiManagementService.getModelSelectorOptions(),
    enabled: enabled && (activeTab === 'ai_config' || activeTab === 'playground'),
  });

  const { data: budget, refetch: refetchBudget } = useQuery({
    queryKey: ['agent-budget', agentId],
    queryFn: () => agentEnterpriseService.getBudgets(agentId),
    enabled: enabled && activeTab === 'budget',
  });

  const { data: usage } = useQuery({
    queryKey: ['agent-usage', agentId],
    queryFn: () => agentEnterpriseService.getUsage(agentId, '30d'),
    enabled: enabled && activeTab === 'analytics',
  });

  useEffect(() => {
    if (config) {
      setModelMode(config.modelSelectionMode);
      setDefaultModel(config.defaultModelSelectorCode);
      setCategory(config.category);
      setEnableRag(config.enableRag);
      setRequireKb(config.requireKnowledgeBase);
      setAllowGeneral(config.allowGeneralKnowledge);
      setAllowUserKb(config.allowUserKnowledgeSelection);
      setMaxOutTokens(config.maximumOutputTokens ? String(config.maximumOutputTokens) : '');
      setMaxHistory(config.maximumHistoryMessages ? String(config.maximumHistoryMessages) : '');
      setTopK(config.retrievalTopK ? String(config.retrievalTopK) : '');
      setNewPromptText(config.systemPrompt);
      setSuggestionsText((config.suggestedPrompts ?? []).join('\n'));
    }
  }, [config]);

  useEffect(() => {
    if (budget) {
      setMonthlyBudget(budget.monthlyBudgetVnd != null ? String(budget.monthlyBudgetVnd) : '');
      setDailyLimit(budget.dailyRequestLimit != null ? String(budget.dailyRequestLimit) : '');
    }
  }, [budget]);

  useEffect(() => {
    if (perms) {
      setVisibilityScope(perms.visibilityScope);
      setSelectedRoleIds(perms.allowedRoleIds);
    }
  }, [perms]);

  useEffect(() => {
    setPgPreview(null);
    setPgPromptVersionId('');
    setPgModelCode('');
  }, [agentId]);

  const saveAiConfigMutation = useMutation({
    mutationFn: () =>
      agentEnterpriseService.updateConfiguration(agentId, {
        category,
        modelSelectionMode: modelMode,
        defaultModelSelectorCode: defaultModel,
        enableRag,
        requireKnowledgeBase: requireKb,
        allowGeneralKnowledge: allowGeneral,
        allowUserKnowledgeSelection: allowUserKb,
        enableTools: false,
        maximumOutputTokens: maxOutTokens ? Number(maxOutTokens) : null,
        maximumHistoryMessages: maxHistory ? Number(maxHistory) : null,
        retrievalTopK: topK ? Number(topK) : null,
        rowVersionBase64: config?.rowVersionBase64,
      }),
    onSuccess: () => {
      toast.success('Đã lưu cấu hình AI Runtime');
      refetchConfig();
      qc.invalidateQueries({ queryKey: ['admin-agents'] });
    },
    onError: (err: Error) => toast.error('Lỗi lưu cấu hình', err.message),
  });

  const publishToggleMutation = useMutation({
    mutationFn: (pub: boolean) =>
      pub ? agentEnterpriseService.publishAgent(agentId) : agentEnterpriseService.unpublishAgent(agentId),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái Publish');
      refetchConfig();
      qc.invalidateQueries({ queryKey: ['admin-agents'] });
    },
    onError: (err: Error) => toast.error('Lỗi', err.message),
  });

  const createPromptMutation = useMutation({
    mutationFn: (publishNow: boolean) =>
      agentEnterpriseService.createPromptVersion(agentId, {
        templateContent: newPromptText,
        changeSummary: changeSummary || 'Cập nhật System Prompt',
        publishImmediately: publishNow,
      }),
    onSuccess: (_, publishNow) => {
      toast.success(publishNow ? 'Đã tạo và Publish phiên bản Prompt mới' : 'Đã lưu bản nháp Prompt');
      setChangeSummary('');
      refetchPrompts();
      refetchConfig();
    },
    onError: (err: Error) => toast.error('Lỗi lưu Prompt', err.message),
  });

  const publishVersionMutation = useMutation({
    mutationFn: (versionId: string) => agentEnterpriseService.publishPromptVersion(agentId, versionId),
    onSuccess: () => {
      toast.success('Đã kích hoạt phiên bản Prompt');
      refetchPrompts();
      refetchConfig();
    },
    onError: (err: Error) => toast.error('Lỗi', err.message),
  });

  const saveSuggestionsMutation = useMutation({
    mutationFn: () =>
      agentEnterpriseService.updateSuggestions(
        agentId,
        suggestionsText.split('\n').map((s) => s.trim()).filter(Boolean),
      ),
    onSuccess: () => {
      toast.success('Đã cập nhật câu hỏi gợi ý');
      refetchConfig();
    },
    onError: (err: Error) => toast.error('Lỗi', err.message),
  });

  const saveBudgetMutation = useMutation({
    mutationFn: () =>
      agentEnterpriseService.updateBudgets(agentId, {
        monthlyBudgetVnd: monthlyBudget ? Number(monthlyBudget) : null,
        dailyRequestLimit: dailyLimit ? Number(dailyLimit) : null,
      }),
    onSuccess: () => {
      toast.success('Đã lưu giới hạn ngân sách Agent');
      refetchBudget();
    },
    onError: (err: Error) => toast.error('Lỗi ngân sách', err.message),
  });

  const savePermissionsMutation = useMutation({
    mutationFn: () =>
      agentEnterpriseService.updatePermissions(agentId, {
        visibilityScope,
        allowedRoleIds: selectedRoleIds,
        allowedUserIds: perms?.allowedUserIds ?? [],
        allowedDepartments: perms?.allowedDepartments ?? [],
      }),
    onSuccess: () => {
      toast.success('Đã cập nhật phân quyền Agent');
      refetchPerms();
      qc.invalidateQueries({ queryKey: ['admin-agents'] });
    },
    onError: (err: Error) => toast.error('Lỗi phân quyền', err.message),
  });

  const toggleKbBindingMutation = useMutation({
    mutationFn: (kbId: string) => {
      const exists = kbBindings.some((b) => b.knowledgeBaseId === kbId);
      const next = exists
        ? kbBindings.filter((b) => b.knowledgeBaseId !== kbId).map((b) => ({
            knowledgeBaseId: b.knowledgeBaseId,
            priority: b.priority,
            isDefault: b.isDefault,
          }))
        : [
            ...kbBindings.map((b) => ({
              knowledgeBaseId: b.knowledgeBaseId,
              priority: b.priority,
              isDefault: b.isDefault,
            })),
            { knowledgeBaseId: kbId, priority: (kbBindings.length + 1) * 10, isDefault: true },
          ];
      return agentEnterpriseService.updateKnowledgeBases(agentId, next);
    },
    onSuccess: () => {
      toast.success('Đã cập nhật liên kết Kho tri thức');
      refetchKbs();
    },
    onError: (err: Error) => toast.error('Lỗi cập nhật KB', err.message),
  });

  const resolvePlaygroundMutation = useMutation({
    mutationFn: () =>
      agentEnterpriseService.resolvePlaygroundRuntime(agentId, {
        promptVersionId: pgPromptVersionId || null,
        modelCode: pgModelCode || null,
      }),
    onSuccess: (res) => {
      setPgPreview(res);
      toast.success('Đã phân giải cấu hình Runtime (0 OpenAI calls)');
    },
    onError: (err: Error) => toast.error('Không thể phân giải Runtime', err.message),
  });

  const runPlaygroundMutation = useMutation({
    mutationFn: () =>
      agentEnterpriseService.runPlaygroundTest(agentId, {
        message: pgTestMessage.trim(),
        promptVersionId: pgPromptVersionId || null,
        modelCode: pgModelCode || null,
      }),
    onSuccess: (res) => {
      setPgRunResult(res);
      toast.success(`Chạy thử hoàn tất (${res.promptVersionTag})`);
    },
    onError: (err: Error) => toast.error('Không thể chạy thử Playground', err.message),
  });

  return (
    <Drawer
      open={Boolean(agent)}
      onClose={onClose}
      widthClassName="max-w-3xl"
      title={agent ? `Quản trị Agent: ${agent.name}` : 'Chi tiết AI Agent'}
      description={agent ? `${agent.code} · ${agent.department}` : undefined}
    >
      {agent && (
        <div className="space-y-5">
          {/* 11-Tab Navigation */}
          <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-background p-1.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-content-secondary hover:bg-surface hover:text-content-primary'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/60 p-3">
                <div className="flex items-center gap-2">
                  <StatusBadge status={agent.status} />
                  <Badge variant={config?.isPublished ? 'success' : 'warning'}>
                    {config?.isPublished ? 'Đã Publish' : 'Bản nháp (Unpublished)'}
                  </Badge>
                  <Badge variant="primary">{config?.category ?? 'GENERAL'}</Badge>
                  <Badge variant="default">Prompt: {config?.activePromptVersionTag ?? 'v1.0'}</Badge>
                </div>
                {!APP_CONFIG.useMockApi && config && (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={publishToggleMutation.isPending}
                    onClick={() => publishToggleMutation.mutate(!config.isPublished)}
                  >
                    {config.isPublished ? 'Gỡ Publish' : 'Publish Agent'}
                  </Button>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-content-secondary">Mô tả ngắn</p>
                <p className="mt-1 text-content-primary">{config?.shortDescription || agent.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-border p-3">
                  <span className="text-content-secondary">Chế độ Model</span>
                  <p className="mt-1 font-semibold text-content-primary">{config?.modelSelectionMode ?? 'AutoDefault'}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <span className="text-content-secondary">Phạm vi hiển thị</span>
                  <p className="mt-1 font-semibold text-content-primary">{config?.visibilityScope ?? 'RoleBased'}</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: AI CONFIG */}
          {activeTab === 'ai_config' && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Nhóm Agent (Category)"
                  value={category}
                  onChange={setCategory}
                  options={[
                    { value: 'GENERAL', label: 'GENERAL — Tổng hợp' },
                    { value: 'HUMAN_RESOURCES', label: 'HUMAN_RESOURCES — Nhân sự' },
                    { value: 'PRODUCTION', label: 'PRODUCTION — Sản xuất' },
                    { value: 'SALES', label: 'SALES — Kinh doanh' },
                    { value: 'DOCUMENT', label: 'DOCUMENT — Văn bản' },
                    { value: 'WORKFLOW', label: 'WORKFLOW — Công việc' },
                    { value: 'INFORMATION_TECHNOLOGY', label: 'INFORMATION_TECHNOLOGY — CNTT' },
                    { value: 'EXECUTIVE', label: 'EXECUTIVE — Ban giám đốc' },
                    { value: 'CUSTOM', label: 'CUSTOM — Tùy chỉnh' },
                  ]}
                />
                <Select
                  label="Chế độ chọn Model"
                  value={modelMode}
                  onChange={setModelMode}
                  options={[
                    { value: 'AutoDefault', label: 'AUTO_DEFAULT — Theo định tuyến mặc định' },
                    { value: 'FixedModel', label: 'FIXED_MODEL — Khóa cố định model' },
                    { value: 'UserSelectAllowed', label: 'USER_SELECT_ALLOWED — Cho chọn trong danh sách phép' },
                  ]}
                />
                <Select
                  label="Model mặc định (Chat Models Only)"
                  value={defaultModel}
                  onChange={setDefaultModel}
                  options={[
                    { value: 'auto', label: 'auto (Mặc định hệ thống)' },
                    ...modelOptions.map((m) => ({ value: m.code, label: `${m.label} (${m.code})` })),
                  ]}
                />
                <Input
                  label="Giới hạn Output Tokens (<= hệ thống)"
                  type="number"
                  value={maxOutTokens}
                  onChange={(e) => setMaxOutTokens(e.target.value)}
                  placeholder="Để trống = theo hệ thống"
                />
                <Input
                  label="Số tin nhắn lịch sử tối đa"
                  type="number"
                  value={maxHistory}
                  onChange={(e) => setMaxHistory(e.target.value)}
                  placeholder="VD: 10"
                />
                <Input
                  label="RAG TopK Chunks"
                  type="number"
                  value={topK}
                  onChange={(e) => setTopK(e.target.value)}
                  placeholder="VD: 5"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg border border-border p-3 text-xs">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={enableRag} onChange={(e) => setEnableRag(e.target.checked)} />
                  Bật RAG (Truy xuất Kho tri thức)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={requireKb} onChange={(e) => setRequireKb(e.target.checked)} />
                  Bắt buộc có Kho tri thức hợp lệ
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={allowGeneral} onChange={(e) => setAllowGeneral(e.target.checked)} />
                  Cho phép kiến thức chung
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={allowUserKb} onChange={(e) => setAllowUserKb(e.target.checked)} />
                  Cho người dùng chọn KB trong quyền
                </label>
              </div>

              <Button isLoading={saveAiConfigMutation.isPending} onClick={() => saveAiConfigMutation.mutate()}>
                Lưu cấu hình AI Runtime
              </Button>
            </div>
          )}

          {/* TAB 3: SYSTEM PROMPT & VERSIONING */}
          {activeTab === 'prompt' && (
            <div className="space-y-4">
              <Textarea
                label="Nội dung System Prompt (Tạo phiên bản bất biến mới, không ghi đè phiên bản đã Publish)"
                rows={6}
                value={newPromptText}
                onChange={(e) => setNewPromptText(e.target.value)}
              />
              <Input
                label="Mô tả thay đổi (Change Description)"
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
                placeholder="VD: Bổ sung hướng dẫn kiểm tra thể thức văn bản"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  isLoading={createPromptMutation.isPending}
                  onClick={() => createPromptMutation.mutate(false)}
                >
                  Lưu bản nháp (Draft)
                </Button>
                <Button
                  isLoading={createPromptMutation.isPending}
                  onClick={() => createPromptMutation.mutate(true)}
                >
                  Lưu & Publish ngay
                </Button>
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-semibold uppercase text-content-secondary">
                  Lịch sử phiên bản Prompt ({promptVersions.length})
                </p>
                {promptVersions.map((v) => (
                  <div key={v.id} className="rounded-lg border border-border bg-background/60 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-content-primary">{v.versionTag}</span>
                        <Badge variant={v.status === 'Published' ? 'success' : 'warning'}>{v.status}</Badge>
                        {v.isActiveForAgent && <Badge variant="primary">Đang áp dụng</Badge>}
                      </div>
                      {!v.isActiveForAgent && (
                        <Button
                          size="sm"
                          variant="secondary"
                          isLoading={publishVersionMutation.isPending}
                          onClick={() => publishVersionMutation.mutate(v.id)}
                        >
                          {v.status === 'Published' ? 'Rollback / Kích hoạt' : 'Publish'}
                        </Button>
                      )}
                    </div>
                    <p className="mt-1 text-content-secondary">{v.changeSummary}</p>
                    <p className="mt-1 line-clamp-2 font-mono text-[11px] text-content-primary">{v.templateContent}</p>
                    <p className="mt-1 text-[10px] text-content-muted">{formatDateTime(v.createdAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: KNOWLEDGE BASES */}
          {activeTab === 'kb' && (
            <div className="space-y-3 text-xs">
              <p className="text-content-secondary">
                Kho tri thức có hiệu lực luôn là <strong>phần giao</strong> giữa KB gắn với Agent và KB người dùng có quyền + đã duyệt Cloud.
              </p>
              <div className="space-y-2">
                {(allKbsData?.items ?? []).map((kb) => {
                  const bound = kbBindings.find((b) => b.knowledgeBaseId === kb.id);
                  return (
                    <div
                      key={kb.id}
                      className="flex items-center justify-between rounded-lg border border-border p-3"
                    >
                      <div>
                        <p className="font-semibold text-content-primary">{kb.name}</p>
                        <p className="text-content-secondary">
                          {kb.code} · {kb.department} · {kb.dataClassification ?? 'Internal'}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={bound ? 'primary' : 'secondary'}
                        isLoading={toggleKbBindingMutation.isPending}
                        onClick={() => toggleKbBindingMutation.mutate(kb.id)}
                      >
                        {bound ? `Đã gắn (Ưu tiên #${bound.priority})` : 'Gắn vào Agent'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: PERMISSIONS */}
          {activeTab === 'permissions' && (
            <div className="space-y-4 text-xs">
              <Select
                label="Phạm vi truy cập (Visibility Scope)"
                value={visibilityScope}
                onChange={setVisibilityScope}
                options={[
                  { value: 'RoleBased', label: 'RoleBased — Theo vai trò RBAC' },
                  { value: 'AllAuthenticated', label: 'AllAuthenticated — Toàn bộ nhân sự đã xác thực' },
                  { value: 'DepartmentBased', label: 'DepartmentBased — Theo phòng ban' },
                  { value: 'ExplicitUsers', label: 'ExplicitUsers — Chỉ người dùng được chỉ định' },
                  { value: 'Disabled', label: 'Disabled — Khóa truy cập' },
                ]}
              />
              <div>
                <p className="mb-2 font-semibold text-content-primary">Vai trò được phép sử dụng:</p>
                <div className="grid grid-cols-2 gap-2">
                  {allRoles.map((r) => {
                    const checked = selectedRoleIds.includes(r.id);
                    return (
                      <label key={r.id} className="flex items-center gap-2 rounded border border-border p-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedRoleIds((prev) =>
                              checked ? prev.filter((id) => id !== r.id) : [...prev, r.id],
                            )
                          }
                        />
                        <span>{r.name} ({r.code})</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <Button isLoading={savePermissionsMutation.isPending} onClick={() => savePermissionsMutation.mutate()}>
                Lưu phân quyền Agent
              </Button>
            </div>
          )}

          {/* TAB 6: SUGGESTED QUESTIONS */}
          {activeTab === 'suggestions' && (
            <div className="space-y-3">
              <Textarea
                label="Danh sách câu hỏi gợi ý (mỗi dòng 1 câu hỏi, tối đa 12 câu)"
                rows={6}
                value={suggestionsText}
                onChange={(e) => setSuggestionsText(e.target.value)}
              />
              <Button isLoading={saveSuggestionsMutation.isPending} onClick={() => saveSuggestionsMutation.mutate()}>
                Lưu câu hỏi gợi ý
              </Button>
            </div>
          )}

          {/* TAB 7: BUDGET */}
          {activeTab === 'budget' && (
            <div className="space-y-4 text-xs">
              {budget && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border p-3">
                    <span className="text-content-secondary">Đã dùng tháng này (Agent)</span>
                    <p className="mt-1 text-base font-bold text-content-primary">
                      {formatCurrencyVnd(budget.currentMonthUsedVnd)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <span className="text-content-secondary">Ngân sách hệ thống còn lại</span>
                    <p className="mt-1 text-base font-bold text-primary">
                      {formatCurrencyVnd(budget.systemRemainingVnd)} / {formatCurrencyVnd(budget.systemMonthlyLimitVnd)}
                    </p>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Giới hạn ngân sách tháng của Agent (VNĐ, <= hệ thống)"
                  type="number"
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                  placeholder="Để trống = dùng hạn mức hệ thống"
                />
                <Input
                  label="Giới hạn số yêu cầu / ngày"
                  type="number"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  placeholder="VD: 100"
                />
              </div>
              <Button isLoading={saveBudgetMutation.isPending} onClick={() => saveBudgetMutation.mutate()}>
                Lưu ngân sách Agent
              </Button>
            </div>
          )}

          {/* TAB 8: API TOOLS (PHASE 08.1 SECURE API TOOL GATEWAY) */}
          {activeTab === 'tools' && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-border bg-surface p-3">
                <div>
                  <p className="font-semibold text-content-primary">Kích hoạt Business API Tools cho Agent</p>
                  <p className="mt-0.5 text-content-secondary">
                    Mặc định tắt. Chỉ thực thi các Tool đã Publish, Read-Only và nằm trong phạm vi quyền dữ liệu người dùng.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 font-medium text-content-primary">
                  <input
                    type="checkbox"
                    checked={agentEnableTools}
                    onChange={(e) => setAgentEnableTools(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-[#0E6481]"
                  />
                  {agentEnableTools ? 'Đang bật' : 'Đang tắt'}
                </label>
              </div>

              <div className="space-y-2.5">
                <p className="font-semibold text-content-primary">
                  Chọn API Tools được phép gán ({selectedToolIds.length} đã chọn)
                </p>
                <div className="max-h-80 space-y-2 overflow-auto rounded-xl border border-border bg-background/50 p-2.5">
                  {(allGatewayTools?.items ?? []).map((t) => {
                    const checked = selectedToolIds.includes(t.id);
                    const method = (t.httpMethod || 'GET').toUpperCase();
                    const methodColor =
                      method === 'GET'
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                        : method === 'POST'
                          ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20'
                          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20';
                    return (
                      <label
                        key={t.id}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 transition-all ${
                          checked
                            ? 'border-primary/50 bg-primary-light/30 shadow-card'
                            : 'border-border bg-surface hover:border-primary/30'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedToolIds((prev) =>
                                e.target.checked ? [...prev, t.id] : prev.filter((id) => id !== t.id),
                              );
                            }}
                            className="mt-0.5 h-4 w-4 shrink-0 accent-[#0E6481]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-content-primary">{t.toolName}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-content-secondary">
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${methodColor}`}
                              >
                                {method}
                              </span>
                              <span className="truncate text-content-primary" title={t.endpointPath}>
                                {t.endpointPath}
                              </span>
                            </div>
                            <p className="mt-1 font-mono text-[11px] text-content-secondary">
                              {t.applicationCode} · fn: {t.functionName || t.toolCode} · {t.responseMode}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge variant={t.isPublished ? 'success' : 'warning'}>
                            {t.isPublished ? `v${t.version} Published` : 'Draft'}
                          </Badge>
                          <Badge variant={t.isEnabled ? 'primary' : 'default'}>
                            {t.isEnabled ? 'Bật' : 'Tắt'}
                          </Badge>
                        </div>
                      </label>
                    );
                  })}
                  {(allGatewayTools?.items ?? []).length === 0 && (
                    <p className="p-4 text-center text-content-secondary">Chưa có API Tool nào trong hệ thống.</p>
                  )}
                </div>
              </div>

              <Button
                isLoading={saveAgentToolsMutation.isPending}
                onClick={() => saveAgentToolsMutation.mutate()}
              >
                Lưu cấu hình API Tools
              </Button>
            </div>
          )}

          {/* TAB 9: PLAYGROUND (SAFE RUNTIME PREVIEW — 0 AUTOMATIC OPENAI CALLS) */}
          {activeTab === 'playground' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-lg border border-border bg-surface p-3 text-content-secondary">
                Playground luôn áp dụng đầy đủ Authentication, RBAC, Cloud Policy và Budget Guard. Không tự động gửi request tới OpenAI khi mở trang.
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Chọn phiên bản Prompt để xem trước Runtime"
                  value={pgPromptVersionId}
                  onChange={setPgPromptVersionId}
                  options={[
                    { value: '', label: 'Phiên bản đang Publish mặc định' },
                    ...promptVersions.map((v) => ({
                      value: v.id,
                      label: `${v.versionTag} (${v.status})${v.isActiveForAgent ? ' — Active' : ''}`,
                    })),
                  ]}
                />
                <Select
                  label="Chọn Model thử nghiệm"
                  value={pgModelCode}
                  onChange={setPgModelCode}
                  options={[
                    { value: '', label: 'Mặc định theo Agent' },
                    ...modelOptions.map((m) => ({ value: m.code, label: `${m.label} (${m.code})` })),
                  ]}
                />
              </div>
              <Button isLoading={resolvePlaygroundMutation.isPending} onClick={() => resolvePlaygroundMutation.mutate()}>
                Kiểm tra cấu hình Runtime thực tế (0 VNĐ)
              </Button>

              {pgPreview && (
                <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="primary">Model: {pgPreview.targetModel.externalModelId}</Badge>
                    <Badge variant="success">Prompt: {pgPreview.prompt.versionTag}</Badge>
                    <Badge variant={pgPreview.budgetCheck.isAllowed ? 'success' : 'danger'}>
                      Budget: {pgPreview.budgetCheck.isAllowed ? 'Hợp lệ' : 'Vượt hạn mức'}
                    </Badge>
                    <Badge variant="default">Tools: {pgPreview.enableTools ? 'ON' : 'LOCKED OFF'}</Badge>
                  </div>
                  <p className="text-content-secondary">
                    Kho tri thức hợp lệ ({pgPreview.authorizedKnowledgeBases.length}):{' '}
                    {pgPreview.authorizedKnowledgeBases.map((k) => k.name).join(', ') || 'Không có KB nào đã duyệt'}
                  </p>
                  <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded border border-border bg-background p-2 font-mono text-[11px] text-content-primary">
                    {pgPreview.prompt.composedSystemInstructions}
                  </pre>
                </div>
              )}

              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-content-primary">Chạy thử trực tiếp (Run Test)</span>
                  <Badge variant="warning">Phát sinh chi phí OpenAI thực tế khi bấm chạy</Badge>
                </div>
                <Textarea
                  label="Câu hỏi kiểm thử (áp dụng Prompt Version đang chọn ở trên, kể cả bản Draft)"
                  rows={3}
                  value={pgTestMessage}
                  onChange={(e) => setPgTestMessage(e.target.value)}
                  placeholder="Nhập câu hỏi kiểm thử Agent..."
                />
                <Button
                  variant="secondary"
                  disabled={!pgTestMessage.trim()}
                  isLoading={runPlaygroundMutation.isPending}
                  onClick={() => runPlaygroundMutation.mutate()}
                >
                  Chạy thử qua RealChatOrchestrator
                </Button>

                {pgRunResult && (
                  <div className="space-y-2 rounded-lg border border-border bg-background/80 p-3">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="primary">Model: {pgRunResult.modelCode}</Badge>
                      <Badge variant="success">Prompt: {pgRunResult.promptVersionTag}</Badge>
                      <Badge variant="default">
                        Tokens: {pgRunResult.inputTokens.toLocaleString()} in / {pgRunResult.outputTokens.toLocaleString()} out
                      </Badge>
                      <Badge variant="primary">Chi phí: {formatCurrencyVnd(pgRunResult.estimatedCostVnd)}</Badge>
                    </div>
                    <div className="whitespace-pre-wrap rounded border border-border bg-surface p-2.5 text-xs text-content-primary">
                      {pgRunResult.content}
                    </div>
                    {pgRunResult.citations.length > 0 && (
                      <div className="space-y-1">
                        <p className="font-semibold text-content-secondary">
                          Nguồn tham khảo ({pgRunResult.citations.length}):
                        </p>
                        {pgRunResult.citations.map((c) => (
                          <div key={`${c.citationIndex}-${c.chunkId}`} className="rounded border border-border/70 p-2">
                            <span className="font-semibold">
                              [Nguồn {c.citationIndex}] {c.documentTitle}
                            </span>{' '}
                            <span className="text-content-muted">
                              ({c.knowledgeBaseName}{c.section ? ` · ${c.section}` : ''} · Tương đồng ngữ nghĩa: {Math.round(c.relevanceScore * 100)}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 10: REAL USAGE ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-content-primary">Thống kê 30 ngày gần nhất (SQL Server thực tế)</span>
                <Badge variant="success">Dữ liệu thực tế</Badge>
              </div>
              {usage ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded border border-border p-3">
                    <span className="text-content-secondary">Tổng Requests</span>
                    <p className="mt-1 text-base font-bold">{usage.totalRequests}</p>
                    <span className="text-[11px] text-content-muted">
                      OK: {usage.completedRequests} · Lỗi: {usage.failedRequests}
                    </span>
                  </div>
                  <div className="rounded border border-border p-3">
                    <span className="text-content-secondary">Người dùng / Hội thoại</span>
                    <p className="mt-1 text-base font-bold">
                      {usage.uniqueUsers} / {usage.conversations}
                    </p>
                  </div>
                  <div className="rounded border border-border p-3">
                    <span className="text-content-secondary">Chi phí ước tính</span>
                    <p className="mt-1 text-base font-bold text-primary">
                      {formatCurrencyVnd(usage.estimatedCostVnd)}
                    </p>
                  </div>
                  <div className="rounded border border-border p-3">
                    <span className="text-content-secondary">Input / Output Tokens</span>
                    <p className="mt-1 font-bold">
                      {usage.inputTokens.toLocaleString()} / {usage.outputTokens.toLocaleString()}
                    </p>
                  </div>
                  <div className="rounded border border-border p-3">
                    <span className="text-content-secondary">RAG / Citations</span>
                    <p className="mt-1 font-bold">
                      {usage.ragRetrievalCount} / {usage.citationCount}
                    </p>
                  </div>
                  <div className="rounded border border-border p-3">
                    <span className="text-content-secondary">Độ trễ TB / Phản hồi</span>
                    <p className="mt-1 font-bold">
                      {usage.averageLatencyMs} ms · 👍 {usage.feedbackPositive} / 👎 {usage.feedbackNegative}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-content-muted">Đang tải thống kê...</p>
              )}
            </div>
          )}

          {/* TAB 11: CHANGE HISTORY */}
          {activeTab === 'history' && (
            <div className="space-y-2 text-xs">
              <p className="text-content-secondary">
                Lịch sử phiên bản Prompt và thời điểm cập nhật cấu hình Agent (Audit Logs chi tiết nằm tại <code>/admin/audit-logs</code>).
              </p>
              {promptVersions.map((v) => (
                <div key={v.id} className="rounded border border-border p-2.5">
                  <div className="flex justify-between">
                    <span className="font-mono font-semibold">{v.versionTag} ({v.status})</span>
                    <span className="text-content-muted">{formatDateTime(v.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-content-secondary">{v.changeSummary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
};
