import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, onSessionExpired, setCsrfToken } from '../services/api.js';

const SESSION_KEY = ['session'];

const adopt = (payload) => {
  setCsrfToken(payload.data.csrfToken);
  return payload.data;
};

/**
 * Đổi danh tính: cập nhật phiên tại chỗ rồi xóa mọi dữ liệu đã tải của danh tính cũ.
 * Không dùng queryClient.clear(): lệnh đó gỡ cả truy vấn phiên khỏi các thành phần đang hiển thị
 * (ví dụ nút Inspector), khiến chúng giữ trạng thái cũ cho tới khi tải lại trang.
 */
function adoptIdentity(queryClient, data) {
  queryClient.setQueryData(SESSION_KEY, data);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
}

export function useSession() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: SESSION_KEY, queryFn: async () => adopt(await api.get('/session')), staleTime: 60000, retry: 1 });

  useEffect(() => onSessionExpired(() => {
    queryClient.setQueryData(SESSION_KEY, (old) => (old ? { ...old, user: null, expired: true } : old));
  }), [queryClient]);

  return { session: query.data ?? null, isLoading: query.isLoading, error: query.error, refetch: query.refetch };
}

/** Đổi danh tính demo. Mọi dữ liệu đã tải của danh tính cũ bị xóa khỏi bộ nhớ đệm. */
export function useSignIn(role) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body) => adopt(await api.post(`/session/${role}`, body)),
    onSuccess: (data) => adoptIdentity(queryClient, data),
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => adopt(await api.delete('/session')),
    onSuccess: (data) => adoptIdentity(queryClient, data),
  });
}
