import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api.js';

/*
 * Mỗi khóa ứng với một lời gọi API và dùng chung giữa các màn hình:
 * Tổng quan, Gói tập và bước chọn gói của luồng đặt lịch cùng đọc ['member','profile'],
 * nên usp_XemHangVaGoi không bị gọi lặp chỉ vì nhiều vùng giao diện cần cùng dữ liệu.
 */
export const memberKeys = {
  profile: ['member', 'profile'],
  appointments: ['member', 'appointments'],
  slots: (packageKey) => ['member', 'slots', packageKey],
  rescheduleOptions: (id) => ['member', 'reschedule-options', id],
  history: ['member', 'history'],
  checkIns: ['member', 'check-ins'],
  invoices: (filters) => ['member', 'invoices', filters.from, filters.to, filters.method || ''],
  invoice: (id) => ['member', 'invoice', id],
};

const data = (promise) => promise.then((payload) => payload.data);
const noRetryOnRefusal = (failureCount, error) => failureCount < 1 && (error.status === 'network_error' || error.status === 'system_error');

export const useProfile = () => useQuery({ queryKey: memberKeys.profile, queryFn: () => data(api.get('/member/profile')), staleTime: 30000, retry: noRetryOnRefusal });
export const useAppointments = () => useQuery({ queryKey: memberKeys.appointments, queryFn: () => data(api.get('/member/pt/appointments')), staleTime: 15000, retry: noRetryOnRefusal });
export const useSlots = (packageKey) => useQuery({ queryKey: memberKeys.slots(packageKey), queryFn: () => data(api.get(`/member/pt/slots?package=${encodeURIComponent(packageKey)}`)), enabled: Boolean(packageKey), staleTime: 0, retry: noRetryOnRefusal });
export const useRescheduleOptions = (id) => useQuery({ queryKey: memberKeys.rescheduleOptions(id), queryFn: () => data(api.get(`/member/pt/appointments/${id}/reschedule-options`)), enabled: Boolean(id), staleTime: 0, gcTime: 0, retry: false });
export const useHistory = (enabled = true) => useQuery({ queryKey: memberKeys.history, queryFn: () => data(api.get('/member/pt/history')), enabled, staleTime: 30000, retry: noRetryOnRefusal });
export const useCheckIns = (enabled = true) => useQuery({ queryKey: memberKeys.checkIns, queryFn: () => data(api.get('/member/check-ins')), enabled, staleTime: 30000, retry: noRetryOnRefusal });

export function useInvoices(filters) {
  const params = new URLSearchParams({ from: filters.from, to: filters.to });
  if (filters.method) params.set('method', filters.method);
  return useQuery({ queryKey: memberKeys.invoices(filters), queryFn: () => data(api.get(`/member/invoices?${params}`)), enabled: Boolean(filters.from && filters.to && filters.from <= filters.to), staleTime: 30000, retry: noRetryOnRefusal });
}

export const useInvoiceDetail = (invoice) => useQuery({
  queryKey: memberKeys.invoice(invoice?.id),
  queryFn: () => data(api.get(`/member/invoices/${invoice.id}?date=${invoice.issuedAt.slice(0, 10)}`)),
  enabled: Boolean(invoice), staleTime: 60000, retry: false,
});

/** Sau mỗi thao tác ghi, tải lại từ server mọi dữ liệu bị ảnh hưởng; giao diện không tự suy ra kết quả. */
function useScheduleMutation(mutationFn) {
  const queryClient = useQueryClient();
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: memberKeys.appointments }),
    queryClient.invalidateQueries({ queryKey: memberKeys.profile }),
    queryClient.invalidateQueries({ queryKey: ['member', 'slots'] }),
    queryClient.invalidateQueries({ queryKey: memberKeys.history }),
  ]);
  // onSettled: kể cả khi bị từ chối, danh sách suất và lịch có thể đã thay đổi phía server.
  return useMutation({ mutationFn, onSettled: refresh });
}

export const useBookAppointment = () => useScheduleMutation((body) => api.post('/member/pt/appointments', body));
export const useCancelAppointment = () => useScheduleMutation((id) => api.post(`/member/pt/appointments/${id}/cancel`));
export const useRescheduleAppointment = () => useScheduleMutation(({ id, date, time }) => api.post(`/member/pt/appointments/${id}/reschedule`, { date, time }));

export function useReviewSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, score, comment }) => api.post(`/member/pt/appointments/${id}/review`, { score, comment }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: memberKeys.history }),
  });
}
