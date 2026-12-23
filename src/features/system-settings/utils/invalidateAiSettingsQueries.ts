import type { QueryClient } from '@tanstack/react-query';

/**
 * Làm mới toàn bộ dữ liệu liên quan sau khi thay đổi cấu hình AI hoặc mô hình mặc định
 * trên toàn hệ thống (không ảnh hưởng mô hình riêng của từng trợ lý AI).
 */
export async function invalidateAllAiDefaultRelatedQueries(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['ai-settings-providers-all'] }),
    queryClient.invalidateQueries({ queryKey: ['ai-settings-credentials-all'] }),
    queryClient.invalidateQueries({ queryKey: ['ai-settings-models-all'] }),
    queryClient.invalidateQueries({ queryKey: ['ai-settings-chat'] }),
    queryClient.invalidateQueries({ queryKey: ['ai-settings-readiness'] }),
    queryClient.invalidateQueries({ queryKey: ['chat-readiness'] }),
    queryClient.invalidateQueries({ queryKey: ['ai-agents'] }),
    queryClient.invalidateQueries({ queryKey: ['ai-agents-selectable-models'] }),
    queryClient.invalidateQueries({ queryKey: ['ai-agent-detail'] }),
    queryClient.invalidateQueries({ queryKey: ['ai-agents-reorder-list'] }),
  ]);
}
