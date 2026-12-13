import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api.js';

/**
 * Đồng hồ dùng cho giá trị mặc định của bộ lọc (hôm nay, tháng này) trong khu vực HLV và Quản lý.
 * Nguồn: đồng hồ SQL Server khi đọc được, ngược lại là đồng hồ backend (xem trường source).
 */
export function useClock() {
  const query = useQuery({ queryKey: ['meta', 'clock'], queryFn: async () => (await api.get('/meta/clock')).data, staleTime: 60000, retry: 1 });
  const now = query.data?.now ?? null;
  return { now, today: now ? now.slice(0, 10) : null, year: now ? Number(now.slice(0, 4)) : null, month: now ? Number(now.slice(5, 7)) : null, source: query.data?.source ?? null, isLoading: query.isLoading, error: query.error, refetch: query.refetch };
}
