import { Link } from 'react-router-dom';
import { Wordmark } from '../../components/Wordmark.jsx';
import { Button } from '../../components/Button.jsx';
import { PATHS } from '../../routes/paths.js';

/** Thanh trên cùng của các trang công khai. */
export function PublicNav({ overlay = false, showLogin = true }) {
  return (
    <header className={`pubnav shell ${overlay ? 'pubnav--overlay' : ''}`}>
      <Link to={PATHS.home} className="pubnav__brand" aria-label="FitLife Hub, trang chủ"><Wordmark size={22} /></Link>
      <nav className="pubnav__links" aria-label="Điều hướng chính">
        <Link className="ulink pubnav__link" to={PATHS.tiers}>Hạng thành viên</Link>
        {showLogin && <Button to={PATHS.access} variant="secondary" size="sm">Đăng nhập</Button>}
      </nav>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="pubfoot shell">
      <Link to={PATHS.home} className="pubfoot__brand" aria-label="FitLife Hub, trang chủ"><Wordmark size={18} /></Link>
      <p className="pubfoot__line">Mỗi chuyển động, một bước tiến.</p>
      <nav className="pubfoot__links" aria-label="Liên kết cuối trang">
        <Link className="ulink" to={PATHS.tiers}>Hạng thành viên</Link>
        <Link className="ulink" to={PATHS.access}>Đăng nhập</Link>
      </nav>
    </footer>
  );
}
