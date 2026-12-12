import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSession, useSignOut } from '../hooks/useSession.js';
import { PATHS } from '../routes/paths.js';

/**
 * Chỉ báo nhỏ khi giao diện đang hiển thị dữ liệu mẫu (Preview Mode). Database Mode không hiển thị gì.
 * Giải thích đầy đủ về hai chế độ nằm trong Performance Inspector và README, không nằm trên giao diện thường.
 */
export function SampleDataTag({ className = '' }) {
  const { session } = useSession();
  if (session?.mode !== 'preview') return null;
  return <span className={`sampletag ${className}`} title="Bạn đang xem dữ liệu mẫu, không phải dữ liệu thật">Dữ liệu mẫu</span>;
}

const ROLE_LABEL = { member: 'Hội viên', trainer: 'Huấn luyện viên', manager: 'Quản lý' };

const accountName = (user) => {
  if (user.role === 'member') return user.name;
  if (user.role === 'trainer') return user.name ?? user.employeeId;
  return user.branchName ?? user.branchId;
};
const accountCode = (user) => {
  if (user.role === 'member') return `Mã hội viên ${user.memberId}`;
  if (user.role === 'trainer') return `Mã ${user.employeeId}`;
  return `Chi nhánh ${user.branchId}`;
};

/**
 * Tài khoản đang đăng nhập: nút gọn trên thanh trên cùng, mở ra tên, loại tài khoản và thao tác chuyển tài khoản.
 * Mục "Công cụ mô phỏng" chỉ xuất hiện khi backend bật công cụ và phiên là phiên vận hành (huấn luyện viên, quản lý).
 */
export function AccountMenu() {
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const signOut = useSignOut();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    const onKeyDown = (event) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('pointerdown', onPointerDown); document.removeEventListener('keydown', onKeyDown); };
  }, [open]);

  const user = session?.user;
  if (!user) return null;
  const role = ROLE_LABEL[user.role];

  return (
    <div className="account" ref={root}>
      <button ref={trigger} type="button" className="account__trigger" aria-haspopup="true" aria-expanded={open} aria-controls="account-menu" aria-label={`Tài khoản: ${role}, ${accountName(user)}`} onClick={() => setOpen((value) => !value)}>
        <svg className="account__icon" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><circle cx="10" cy="7" r="3.25" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M3.5 17c.6-3.2 3.2-5 6.5-5s5.900 1.800 6.500 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        <span className="account__text"><span className="account__role">{role}</span><span className="account__name">{accountName(user)}</span></span>
        <svg className="account__caret" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.500 4.500 6 8l3.500-3.500" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div id="account-menu" className="account__menu">
          <p className="account__who"><strong>{accountName(user)}</strong><span>{role} · {accountCode(user)}</span></p>
          {session.demoTools?.gate && <Link className="account__item" to={PATHS.gateSimulator}>Công cụ mô phỏng</Link>}
          <button type="button" className="account__item" disabled={signOut.isPending} onClick={() => signOut.mutate(undefined, { onSuccess: () => navigate(PATHS.access) })}>Chuyển tài khoản</button>
        </div>
      )}
    </div>
  );
}

/** Cụm bên phải của thanh trên cùng, dùng chung cho ba khu vực. */
export function AccountArea() {
  return (
    <div className="apptop__account">
      <SampleDataTag />
      <AccountMenu />
    </div>
  );
}
