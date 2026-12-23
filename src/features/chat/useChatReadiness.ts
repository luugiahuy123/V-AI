import { useQuery } from '@tanstack/react-query';
import { aiSettingsService } from '@/services/aiSettingsService';

export const CHAT_READINESS_QUERY_KEY = ['chat-readiness'] as const;

export function useChatReadiness() {
  const query = useQuery({
    queryKey: CHAT_READINESS_QUERY_KEY,
    queryFn: () => aiSettingsService.getChatReadiness(),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
    refetchOnMount: 'always',
    retry: 1,
  });

  const isReady = query.data?.isReady === true;
  const fallbackMessage = query.isError
    ? 'Không thể kiểm tra trạng thái sẵn sàng của Trợ lý AI. Vui lòng thử lại.'
    : query.isLoading
      ? 'Đang kiểm tra trạng thái Trợ lý AI...'
      : 'Trợ lý AI hiện chưa sẵn sàng. Vui lòng thử lại sau.';

  return {
    isReady,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    status: query.data?.status ?? null,
    message: isReady ? query.data?.message ?? '' : query.data?.message || fallbackMessage,
    refetch: query.refetch,
  };
}
