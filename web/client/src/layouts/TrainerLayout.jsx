import { Link, NavLink, Outlet } from 'react-router-dom';
import { Wordmark } from '../components/Wordmark.jsx';
import { PATHS } from '../routes/paths.js';
import { AccountArea } from './AppChrome.jsx';

/** Khu vực huấn luyện viên: bố cục lấy lịch dạy làm trục. Không có thanh bên, không có số liệu quản trị. */
export default function TrainerLayout() {
  return (
    <div className="theme-app trainer">
      <a className="skip-link" href="#noi-dung">Bỏ qua điều hướng</a>
      <header className="apptop apptop--trainer">
        <div className="shell apptop__row">
          <Link to="/" className="apptop__brand" aria-label="FitLife Hub, trang chủ"><Wordmark size={20} /></Link>
          <AccountArea />
        </div>
        <div className="shell trainer-nav-shell">
          <nav className="trainer-nav" aria-label="Khu vực huấn luyện viên">
            <NavLink end to={PATHS.trainer.root} className={({ isActive }) => `trainer-nav__link ${isActive ? 'is-active' : ''}`}>Lịch dạy</NavLink>
            <NavLink to={PATHS.trainer.earnings} className={({ isActive }) => `trainer-nav__link ${isActive ? 'is-active' : ''}`}>Thu nhập PT</NavLink>
          </nav>
        </div>
      </header>
      <main id="noi-dung" className="shell appmain">
        <Outlet />
      </main>
    </div>
  );
}
