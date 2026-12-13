import { useEffect, useId, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/Button.jsx';
import { ErrorNotice, LoadingBlock, Notice } from '../../components/States.jsx';
import { useSession, useSignIn, useSignOut } from '../../hooks/useSession.js';
import { api } from '../../services/api.js';
import { HOME_BY_ROLE, PATHS } from '../../routes/paths.js';
import { PublicNav } from './PublicChrome.jsx';

const ROLES = [
  { key: 'member', param: 'hoi-vien', label: 'Hội viên' },
  { key: 'trainer', param: 'hlv', label: 'Huấn luyện viên' },
  { key: 'manager', param: 'quan-ly', label: 'Quản lý' },
];

const describeUser = (user) => {
  if (user.role === 'member') return `${user.name} · Hội viên`;
  if (user.role === 'trainer') return `${user.name ?? user.employeeId} · Huấn luyện viên`;
  return `${user.branchName} · Quản lý`;
};

/** Danh sách tài khoản mẫu, thu gọn theo mặc định. Chỉ hiện khi backend có gửi tài khoản mẫu cho chế độ đang chạy. */
function SampleAccounts({ samples, onPick }) {
  if (!samples || samples.length === 0) return null;
  return (
    <details className="samples">
      <summary>Tài khoản mẫu</summary>
      <ul className="samples__list">
        {samples.map((sample) => (
          <li key={sample.id}>
            <button type="button" className="samples__item" onClick={() => onPick(String(sample.id))}>
              <span className="numeric">{sample.id}</span>
              {sample.note && <span>{sample.note}</span>}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

function MemberForm({ session, onDone }) {
  const [memberId, setMemberId] = useState('');
  const signIn = useSignIn('member');
  const submit = (event) => {
    event.preventDefault();
    if (!memberId.trim()) return;
    signIn.mutate({ memberId: memberId.trim() }, { onSuccess: onDone });
  };
  return (
    <form className="login__form" onSubmit={submit} noValidate>
      <label className="field">
        <span className="field__label">Mã hội viên</span>
        <input className="input" inputMode="numeric" pattern="[0-9]*" autoComplete="username" value={memberId} onChange={(e) => setMemberId(e.target.value.replace(/\D/g, '').slice(0, 10))} />
      </label>
      <ErrorNotice error={signIn.error} compact />
      <Button type="submit" variant="primary" busy={signIn.isPending} disabled={!memberId}>Đăng nhập</Button>
      <SampleAccounts samples={session.sampleAccounts?.members} onPick={setMemberId} />
    </form>
  );
}

function TrainerForm({ session, onDone }) {
  const [employeeId, setEmployeeId] = useState('');
  const signIn = useSignIn('trainer');
  const submit = (event) => {
    event.preventDefault();
    if (!employeeId.trim()) return;
    signIn.mutate({ employeeId: employeeId.trim() }, { onSuccess: onDone });
  };
  return (
    <form className="login__form" onSubmit={submit} noValidate>
      <label className="field">
        <span className="field__label">Mã huấn luyện viên</span>
        <input className="input" autoComplete="username" autoCapitalize="characters" spellCheck="false" maxLength={6} value={employeeId} onChange={(e) => setEmployeeId(e.target.value.toUpperCase())} />
      </label>
      <ErrorNotice error={signIn.error} compact />
      <Button type="submit" variant="primary" busy={signIn.isPending} disabled={!employeeId}>Đăng nhập</Button>
      <SampleAccounts samples={session.sampleAccounts?.trainers} onPick={setEmployeeId} />
    </form>
  );
}

function ManagerForm({ onDone }) {
  const [branchId, setBranchId] = useState('');
  const branches = useQuery({ queryKey: ['session', 'branches'], queryFn: async () => (await api.get('/session/branches')).data.branches, staleTime: 300000, retry: false });
  const signIn = useSignIn('manager');
  const submit = (event) => {
    event.preventDefault();
    if (!branchId) return;
    signIn.mutate({ branchId }, { onSuccess: onDone });
  };

  if (branches.isLoading) return <LoadingBlock label="Đang tải danh sách chi nhánh" lines={2} />;
  if (branches.error) return <ErrorNotice error={branches.error} onRetry={branches.refetch} compact />;

  return (
    <form className="login__form" onSubmit={submit} noValidate>
      <label className="field">
        <span className="field__label">Chi nhánh quản lý</span>
        <select className="select" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          <option value="">Chọn chi nhánh</option>
          {branches.data.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>
      </label>
      <ErrorNotice error={signIn.error} compact />
      <Button type="submit" variant="primary" busy={signIn.isPending} disabled={!branchId}>Đăng nhập</Button>
    </form>
  );
}

/** Trang đăng nhập: chọn loại tài khoản rồi nhập mã. Không có nội dung nào khác. */
export default function AccessPage() {
  const { session, isLoading, error, refetch } = useSession();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initial = ROLES.find((r) => r.param === params.get('vai-tro'))?.key ?? 'member';
  const [role, setRole] = useState(initial);
  const panelId = useId();

  useEffect(() => { document.title = 'Đăng nhập · FitLife Hub'; }, []);

  const goHome = (data) => {
    const next = params.get('tiep');
    const home = HOME_BY_ROLE[data.user.role];
    const toolAllowed = next === PATHS.gateSimulator && data.demoTools?.gate;
    navigate(next && (next.startsWith(home) || toolAllowed) ? next : home, { replace: true });
  };

  const onTabKey = (event) => {
    const index = ROLES.findIndex((item) => item.key === role);
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = ROLES[(index + step + ROLES.length) % ROLES.length];
    setRole(next.key);
    document.getElementById(`tab-${next.key}`)?.focus();
  };

  return (
    <div className="theme-public login">
      <span className="login__plane" aria-hidden="true" />
      <PublicNav showLogin={false} />
      <main className="shell login__main">
        <section className="login__panel" aria-labelledby="login-title">
          <h1 id="login-title" className="page-title">Đăng nhập</h1>

          {isLoading && <LoadingBlock label="Đang kết nối" lines={3} />}
          {error && <ErrorNotice error={error} onRetry={refetch} />}

          {session && (
            <>
              {(params.get('het-phien') || session.expired) && !session.user && (
                <Notice tone="warning" title="Phiên đăng nhập đã hết hạn">Vui lòng đăng nhập lại để tiếp tục.</Notice>
              )}

              {session.user ? (
                <div className="login__current">
                  <p className="login__lead">Bạn đang đăng nhập</p>
                  <p className="login__who">{describeUser(session.user)}</p>
                  <div className="login__actions">
                    <Button variant="primary" to={HOME_BY_ROLE[session.user.role]}>Tiếp tục</Button>
                    <Button variant="secondary" busy={signOut.isPending} onClick={() => signOut.mutate()}>Chuyển tài khoản</Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="login__lead">Chọn loại tài khoản để tiếp tục.</p>
                  <div className="roletabs" role="tablist" aria-label="Loại tài khoản" onKeyDown={onTabKey}>
                    {ROLES.map((item) => (
                      <button key={item.key} type="button" role="tab" id={`tab-${item.key}`} aria-selected={role === item.key} aria-controls={panelId} tabIndex={role === item.key ? 0 : -1} className={`roletab ${role === item.key ? 'is-active' : ''}`} onClick={() => setRole(item.key)}>
                        {item.label}
                      </button>
                    ))}
                    <span className="roletabs__bar" style={{ '--index': ROLES.findIndex((item) => item.key === role) }} aria-hidden="true" />
                  </div>
                  <div id={panelId} role="tabpanel" aria-labelledby={`tab-${role}`} key={role} className="login__tabpanel">
                    {role === 'member' && <MemberForm session={session} onDone={goHome} />}
                    {role === 'trainer' && <TrainerForm session={session} onDone={goHome} />}
                    {role === 'manager' && <ManagerForm onDone={goHome} />}
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
