import { Link, NavLink, Outlet } from 'react-router-dom';
import { Wordmark } from '../components/Wordmark.jsx';
import { IconHistory, IconInvoices, IconOverview, IconPackages, IconSchedule } from '../components/Icons.jsx';
import { PATHS } from '../routes/paths.js';
import { AccountArea } from './AppChrome.jsx';

const NAV = [
  { to: PATHS.member.root, end: true, label: 'Tổng quan', Icon: IconOverview },
  { to: PATHS.member.schedule, label: 'Lịch PT', Icon: IconSchedule },
  { to: PATHS.member.packages, label: 'Gói tập', Icon: IconPackages },
  { to: PATHS.member.history, label: 'Lịch sử', Icon: IconHistory },
  { to: PATHS.member.invoices, label: 'Hóa đơn', Icon: IconInvoices },
];

/**
 * Member Portal: trải nghiệm cá nhân, ưu tiên điện thoại.
 * Điện thoại và tablet dọc: thanh điều hướng dưới, vừa tầm ngón cái. Từ 900 px: điều hướng ngang trên đầu trang.
 */
export default function MemberLayout() {
  return (
    <div className="theme-app member">
      <a className="skip-link" href="#noi-dung">Bỏ qua điều hướng</a>
      <header className="apptop">
        <div className="shell apptop__row">
          <Link to="/" className="apptop__brand" aria-label="FitLife Hub, trang chủ"><Wordmark size={20} /></Link>
          <nav className="apptop__nav" aria-label="Khu vực hội viên">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `apptop__link ${isActive ? 'is-active' : ''}`}>{item.label}</NavLink>
            ))}
          </nav>
          <AccountArea />
        </div>
      </header>

      <main id="noi-dung" className="shell appmain appmain--member">
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Điều hướng hội viên">
        {NAV.map(({ to, end, label, Icon }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `tabbar__item ${isActive ? 'is-active' : ''}`}>
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
