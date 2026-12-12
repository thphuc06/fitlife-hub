import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Wordmark } from '../components/Wordmark.jsx';
import { useSession, useSignIn } from '../hooks/useSession.js';
import { api } from '../services/api.js';
import { MANAGEMENT_SECTIONS, PATHS } from '../routes/paths.js';
import { AccountArea } from './AppChrome.jsx';

/**
 * Khu vực quản lý: bố cục ưu tiên desktop. Thanh bên chia ba cụm báo cáo (bộ chọn nhóm báo cáo trên màn hình hẹp),
 * bộ chọn chi nhánh ở đầu trang. Đổi chi nhánh là đổi phiên ở backend, nên mọi báo cáo được tải lại.
 */
export default function ManagementLayout() {
  const { session } = useSession();
  const user = session.user;
  const branches = useQuery({ queryKey: ['session', 'branches'], queryFn: async () => (await api.get('/session/branches')).data.branches, staleTime: 300000, retry: false });
  const switchBranch = useSignIn('manager');
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const groups = [...new Set(MANAGEMENT_SECTIONS.map(section => section.group))];
  const currentPath = pathname.replace(/\/$/, '') || PATHS.management.root;
  const navName = (section) => section.name;

  return (
    <div className="theme-app management">
      <a className="skip-link" href="#noi-dung">Bỏ qua điều hướng</a>
      <header className="apptop">
        <div className="mgmt__top">
          <Link to="/" className="apptop__brand" aria-label="FitLife Hub, trang chủ"><Wordmark size={20} /></Link>
          <label className="mgmt__branch">
            <span className="label">Chi nhánh</span>
            <select className="select" value={user.branchId} disabled={switchBranch.isPending || !branches.data} onChange={(e) => switchBranch.mutate({ branchId: e.target.value })}>
              {(branches.data ?? [{ id: user.branchId, name: user.branchName }]).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <AccountArea />
        </div>
      </header>
      <div className="mgmt__body">
        <nav className="mgmt__side" aria-label="Báo cáo">
          <NavLink to={PATHS.management.root} end className={({ isActive }) => `mgmt__link ${isActive ? 'is-active' : ''}`}>Tổng quan</NavLink>
          {groups.map((group, index) => (
            <section className="mgmt__cluster" key={group} aria-labelledby={`mgmt-group-${index}`}>
              <h2 className="mgmt__group" id={`mgmt-group-${index}`}>{group}</h2>
              <ul className="mgmt__children">
                {MANAGEMENT_SECTIONS.filter(section => section.group === group).map(section => (
                  <li key={section.slug}><NavLink to={`${PATHS.management.root}/${section.slug}`} className={({ isActive }) => `mgmt__link ${isActive ? 'is-active' : ''}`}>{navName(section)}</NavLink></li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        <nav className="mgmt__compact" aria-label="Điều hướng quản lý">
          <label className="mgmt__compact-label"><span>Báo cáo</span>
            <select className="select" value={currentPath} onChange={event => navigate(event.target.value)}>
              <option value={PATHS.management.root}>Tổng quan</option>
              {groups.map(group => <optgroup key={group} label={group}>
                {MANAGEMENT_SECTIONS.filter(section => section.group === group).map(section => <option key={section.slug} value={`${PATHS.management.root}/${section.slug}`}>{navName(section)}</option>)}
              </optgroup>)}
            </select>
          </label>
        </nav>
        <main id="noi-dung" className="mgmt__main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
