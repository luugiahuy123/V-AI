import React, { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Button,
  Input,
  Modal,
  MultiSelect,
  Select,
  Textarea,
} from '@/components/ui';
import type { AIAgent, AgentStatus, KnowledgeBase, ApiTool, RoleItem, ModelSelectorOption } from '@/types';

const agentFormSchema = z.object({
  code: z.string().min(2, 'Mã Agent cần tối thiểu 2 ký tự'),
  name: z.string().min(2, 'Tên Agent cần tối thiểu 2 ký tự'),
  department: z.string().min(2, 'Vui lòng nhập phòng ban phụ trách'),
  icon: z.string().min(1, 'Chọn biểu tượng'),
  description: z.string().min(10, 'Mô tả cần tối thiểu 10 ký tự'),
  systemPrompt: z.string().min(10, 'System Prompt cần tối thiểu 10 ký tự'),
  defaultModel: z.string().min(1, 'Chọn Model mặc định'),
  knowledgeBases: z.array(z.string()),
  allowedTools: z.array(z.string()),
  allowedRoles: z.array(z.string()).min(1, 'Chọn ít nhất 1 vai trò được phép sử dụng'),
  status: z.enum(['active', 'inactive', 'draft']),
});

export type AgentFormValues = z.infer<typeof agentFormSchema>;

const ICON_OPTIONS = [
  { value: 'Sparkles', label: 'Sparkles — Tổng hợp' },
  { value: 'Users', label: 'Users — Nhân sự' },
  { value: 'Factory', label: 'Factory — Sản xuất' },
  { value: 'TrendingUp', label: 'TrendingUp — Kinh doanh' },
  { value: 'FileSignature', label: 'FileSignature — Văn bản' },
  { value: 'CheckSquare', label: 'CheckSquare — Công việc' },
  { value: 'Server', label: 'Server — Hạ tầng IT' },
  { value: 'Briefcase', label: 'Briefcase — Ban giám đốc' },
];

export interface AgentFormModalProps {
  open: boolean;
  onClose: () => void;
  editingAgent: AIAgent | null;
  modelOptions: ModelSelectorOption[];
  knowledgeBases: KnowledgeBase[];
  tools: ApiTool[];
  roles: RoleItem[];
  isSubmitting?: boolean;
  onSave: (values: AgentFormValues) => void;
}

export const AgentFormModal: React.FC<AgentFormModalProps> = ({
  open,
  onClose,
  editingAgent,
  modelOptions,
  knowledgeBases,
  tools,
  roles,
  isSubmitting = false,
  onSave,
}) => {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AgentFormValues>({
    resolver: zodResolver(agentFormSchema),
    defaultValues: {
      code: '',
      name: '',
      department: 'Toàn công ty',
      icon: 'Sparkles',
      description: '',
      systemPrompt: '',
      defaultModel: 'auto',
      knowledgeBases: [],
      allowedTools: [],
      allowedRoles: ['SYSTEM_ADMIN', 'EMPLOYEE'],
      status: 'active',
    },
  });

  useEffect(() => {
    if (editingAgent) {
      reset({
        code: editingAgent.code,
        name: editingAgent.name,
        department: editingAgent.department,
        icon: editingAgent.icon,
        description: editingAgent.description,
        systemPrompt: editingAgent.systemPrompt,
        defaultModel: editingAgent.defaultModel,
        knowledgeBases: editingAgent.knowledgeBases,
        allowedTools: editingAgent.allowedTools,
        allowedRoles: editingAgent.allowedRoles,
        status: editingAgent.status,
      });
    } else {
      reset({
        code: '',
        name: '',
        department: 'Toàn công ty',
        icon: 'Sparkles',
        description: '',
        systemPrompt:
          'Bạn là trợ lý chuyên trách thuộc hệ thống Vinh Gia AI Hub. Luôn phản hồi chính xác bằng tiếng Việt.',
        defaultModel: 'auto',
        knowledgeBases: ['kb-policy'],
        allowedTools: [],
        allowedRoles: ['SYSTEM_ADMIN', 'EMPLOYEE'],
        status: 'active',
      });
    }
  }, [editingAgent, reset, open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingAgent ? `Chỉnh sửa: ${editingAgent.name}` : 'Thêm mới AI Agent'}
      description="Thiết lập vai trò, System Prompt, nguồn tri thức RAG và công cụ nghiệp vụ cho trợ lý AI."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={handleSubmit(onSave)} isLoading={isSubmitting}>
            {editingAgent ? 'Cập nhật Agent' : 'Tạo mới Agent'}
          </Button>
        </>
      }
    >
      <form className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleSubmit(onSave)}>
        <Input
          label="Tên trợ lý AI"
          required
          placeholder="vd: Trợ lý kế hoạch vật tư"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="Mã định danh (Code)"
          required
          placeholder="vd: VAI_MRP"
          error={errors.code?.message}
          {...register('code')}
        />
        <Input
          label="Phòng ban nghiệp vụ"
          required
          placeholder="vd: Khối Sản xuất"
          error={errors.department?.message}
          {...register('department')}
        />

        <Controller
          control={control}
          name="icon"
          render={({ field }) => (
            <Select
              label="Biểu tượng (Icon)"
              options={ICON_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              error={errors.icon?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="defaultModel"
          render={({ field }) => (
            <Select
              label="Mô hình mặc định"
              options={modelOptions.map((m) => ({ value: m.code, label: m.label }))}
              value={field.value}
              onChange={field.onChange}
              error={errors.defaultModel?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <Select
              label="Trạng thái"
              options={[
                { value: 'active', label: 'Hoạt động (Active)' },
                { value: 'inactive', label: 'Tạm ngưng (Inactive)' },
                { value: 'draft', label: 'Bản nháp (Draft)' },
              ]}
              value={field.value}
              onChange={(v) => field.onChange(v as AgentStatus)}
            />
          )}
        />

        <div className="sm:col-span-2">
          <Textarea
            label="Mô tả chức năng"
            required
            rows={2}
            error={errors.description?.message}
            {...register('description')}
          />
        </div>

        <div className="sm:col-span-2">
          <Textarea
            label="System Prompt"
            required
            rows={4}
            error={errors.systemPrompt?.message}
            {...register('systemPrompt')}
          />
        </div>

        <Controller
          control={control}
          name="knowledgeBases"
          render={({ field }) => (
            <MultiSelect
              label="Kho tri thức được gắn kết"
              options={knowledgeBases.map((kb) => ({ value: kb.id, label: kb.name }))}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />

        <Controller
          control={control}
          name="allowedTools"
          render={({ field }) => (
            <MultiSelect
              label="API Tools được phép gọi"
              options={tools.map((t) => ({ value: t.toolCode, label: `${t.toolCode} (${t.applicationName})` }))}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />

        <div className="sm:col-span-2">
          <Controller
            control={control}
            name="allowedRoles"
            render={({ field }) => (
              <MultiSelect
                label="Vai trò được phép sử dụng"
                options={roles.map((r) => ({ value: r.code, label: r.name }))}
                value={field.value}
                onChange={field.onChange}
                error={errors.allowedRoles?.message}
              />
            )}
          />
        </div>
      </form>
    </Modal>
  );
};
