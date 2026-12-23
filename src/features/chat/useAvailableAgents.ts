import { useQuery } from '@tanstack/react-query';
import { availableAgentsService } from '@/services/availableAgentsService';

export const AVAILABLE_AGENTS_QUERY_KEY = ['chat', 'available-agents'] as const;

export function useAvailableAgents() {
  const query = useQuery({
    queryKey: AVAILABLE_AGENTS_QUERY_KEY,
    queryFn: ({ signal }) => availableAgentsService.getAvailableAgents(signal),
    staleTime: 60_000,
    retry: 1,
  });

  return {
    agents: query.data ?? [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    refetch: query.refetch,
  };
}
