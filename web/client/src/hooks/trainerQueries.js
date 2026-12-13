import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api.js';
import { useSession } from './useSession.js';

const noRetryOnRefusal = (failureCount, error) => failureCount < 1 && (error.status === 'network_error' || error.status === 'system_error');
const data = (promise) => promise.then((payload) => payload.data);

export const useTrainerDay = (date, enabled = true) => useQuery({
  queryKey: ['trainer', 'day', date ?? 'today'],
  queryFn: () => data(api.get(`/trainer/schedule${date ? `?date=${date}` : ''}`)),
  enabled, staleTime: 15000, retry: noRetryOnRefusal,
});

/** Lịch tuần: một request, backend gọi usp_LichDayHLV 7 lần tuần tự (SP chỉ nhận một ngày). */
export const useTrainerWeek = (start, enabled = true) => useQuery({
  queryKey: ['trainer', 'week', start],
  queryFn: () => data(api.get(`/trainer/schedule/week?start=${start}`)),
  enabled: Boolean(start) && enabled, staleTime: 15000, retry: noRetryOnRefusal,
});

/** Ghi kết quả buổi PT. Không tự thử lại; dù thành công hay bị từ chối đều tải lại lịch từ máy chủ. */
export function useRecordResult() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, result }) => api.post(`/trainer/appointments/${id}/result`, { result }),
    retry: false,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['trainer'] }),
  });
}

/** Hủy lịch của HLV; không gửi mã HLV hay bên hủy từ trình duyệt. */
export function useTrainerCancel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, date }) => api.post(`/trainer/appointments/${id}/cancel`, { date }),
    retry: false,
    onSettled: () => Promise.all(['trainer', 'member', 'management'].map((role) => queryClient.invalidateQueries({ queryKey: [role] }))),
  });
}

/** Định danh nằm trong query key để không tái sử dụng thu nhập của tài khoản trước. */
export function useTrainerEarnings(period) {
  const { session } = useSession();
  const employeeId = session?.user?.role === 'trainer' ? session.user.employeeId : null;
  return useQuery({
    queryKey: ['trainer', employeeId, 'earnings', period?.year, period?.month],
    queryFn: () => data(api.get(`/trainer/earnings?year=${period.year}&month=${period.month}`)),
    enabled: Boolean(employeeId && period), staleTime: 15000, retry: noRetryOnRefusal,
  });
}
