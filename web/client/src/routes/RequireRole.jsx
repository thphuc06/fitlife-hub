import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from '../hooks/useSession.js';
import { LoadingBlock, ErrorNotice } from '../components/States.jsx';
import { HOME_BY_ROLE, PATHS } from './paths.js';

/**
 * Chặn route theo vai trò ở phía giao diện. Đây chỉ là điều hướng:
 * quyền thật do backend kiểm tra trên từng API bằng session.
 */
export function RequireRole({ role, children }) {
  const { session, isLoading, error, refetch } = useSession();
  const location = useLocation();

  if (isLoading) return <div className="theme-app"><div className="shell" style={{ paddingTop: '4rem' }}><LoadingBlock label="Đang kiểm tra phiên làm việc" /></div></div>;
  if (error) return <div className="theme-app"><div className="shell" style={{ paddingTop: '4rem' }}><ErrorNotice error={error} onRetry={refetch} /></div></div>;

  const user = session?.user;
  if (!user) {
    const params = new URLSearchParams({ tiep: location.pathname });
    if (session?.expired) params.set('het-phien', '1');
    return <Navigate to={`${PATHS.access}?${params}`} replace />;
  }
  const allowed = Array.isArray(role) ? role : [role];
  if (!allowed.includes(user.role)) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;
  return children;
}
