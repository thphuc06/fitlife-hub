import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useSession } from './useSession.js';

const noRetryOnRefusal = (failureCount, error) => failureCount < 1 && (error.status === 'network_error' || error.status === 'system_error');

/**
 * Một báo cáo quản lý = một endpoint = một Stored Procedure. Khóa truy vấn gồm chi nhánh của phiên và toàn bộ tham số,
 * nên khi đổi bộ lọc, kết quả của bộ lọc cũ không bao giờ hiện dưới tiêu đề của bộ lọc mới.
 */
export function useReport(path, params = {}, enabled = true) {
  const { session } = useSession();
  const branchId = session?.user?.branchId ?? null;
  const search = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  return useQuery({
    queryKey: ['management', branchId, path, search],
    queryFn: async () => (await api.get(`/management/${path}${search ? `?${search}` : ''}`)).data,
    enabled: Boolean(branchId) && enabled,
    staleTime: 30000,
    retry: noRetryOnRefusal,
  });
}
