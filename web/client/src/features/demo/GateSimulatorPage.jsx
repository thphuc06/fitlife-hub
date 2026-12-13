import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button.jsx';
import { ErrorNotice, LoadingBlock, Notice } from '../../components/States.jsx';
import { Wordmark } from '../../components/Wordmark.jsx';
import { useSession } from '../../hooks/useSession.js';
import { AccountArea } from '../../layouts/AppChrome.jsx';
import { api } from '../../services/api.js';
import { HOME_BY_ROLE } from '../../routes/paths.js';
import { gateChoices, reconcileGateKey } from '../../lib/gate.js';

const OUTCOME = { opened: 'Cửa mở', closed: 'Đã ghi giờ ra', rejected: 'Bị từ chối', error: 'Lỗi' };
const browserTime = () => new Date().toLocaleTimeString('vi-VN', { hour12: false });

/**
 * Công cụ mô phỏng: cửa kiểm soát. Dành cho người vận hành buổi demo, đóng vai thiết bị tại cửa: gửi mã hội viên và mã cửa,
 * rồi hiển thị đúng kết quả trả về (usp_CheckIn, usp_CheckOut). Không thuộc khu vực của vai trò nào.
 * Ở Database Mode mỗi thao tác được chấp nhận ghi thật một dòng và không hoàn tác được.
 */
export default function GateSimulatorPage() {
  const { session } = useSession();
  const queryClient = useQueryClient();
  const user = session.user;
  const enabled = Boolean(session.demoTools?.gate);
  const options = useQuery({ queryKey: ['gate', 'options'], queryFn: async () => (await api.get('/demo/gate/options')).data, staleTime: 300000, retry: false, enabled });
  const [memberId, setMemberId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [gateKey, setGateKey] = useState('G1');
  const [manualGate, setManualGate] = useState(null);
  const [log, setLog] = useState([]);
  useEffect(() => { document.title = 'Công cụ mô phỏng · FitLife Hub'; }, []);
  useEffect(() => {
    if (options.data && !branchId) setBranchId(options.data.defaultBranchId ?? options.data.branches[0]?.id ?? '');
  }, [options.data, branchId]);
  // Chỉ đưa ra các cửa có tại chi nhánh đang chọn; cửa đang chọn không còn hợp lệ thì chuyển về cửa đầu tiên.
  const choices = gateChoices(options.data?.branches, branchId);
  useEffect(() => {
    setGateKey((current) => reconcileGateKey(current, gateChoices(options.data?.branches, branchId)));
  }, [options.data, branchId]);
  const changeBranch = (id) => {
    setBranchId(id);
    setGateKey((current) => reconcileGateKey(current, gateChoices(options.data?.branches, id)));
    setManualGate(null);
  };

  const effectiveMember = memberId;
  const composedGate = branchId ? `${branchId}${gateKey}` : '';
  const gateId = (manualGate ?? composedGate).toUpperCase();

  const append = (action, outcome, detail) => setLog((entries) => [{ id: `${Date.now()}-${entries.length}`, at: browserTime(), action, member: effectiveMember, gate: action === 'Check-in' ? gateId : '', outcome, detail }, ...entries].slice(0, 20));
  const refreshAffected = () => {
    // Lượt check-in ảnh hưởng tới lịch sử của hội viên và báo cáo vận hành: tải lại khi quay về các màn hình đó.
    queryClient.invalidateQueries({ queryKey: ['member', 'check-ins'] });
    queryClient.invalidateQueries({ queryKey: ['management'] });
  };
  const onError = (action) => (error) => append(action, error.status === 'rejected' ? 'rejected' : 'error', error.message);

  const checkIn = useMutation({
    mutationFn: () => api.post('/demo/gate/check-in', { memberId: effectiveMember, gateId }),
    retry: false,
    onSuccess: (payload) => { append('Check-in', 'opened', payload.message); refreshAffected(); },
    onError: onError('Check-in'),
  });
  const checkOut = useMutation({
    mutationFn: () => api.post('/demo/gate/check-out', { memberId: effectiveMember }),
    retry: false,
    onSuccess: (payload) => { append('Check-out', 'closed', payload.message); refreshAffected(); },
    onError: onError('Check-out'),
  });
  const pending = checkIn.isPending || checkOut.isPending;
  const last = checkIn.submittedAt > checkOut.submittedAt ? checkIn : checkOut;
  const memberReady = /^\d{1,10}$/.test(effectiveMember);
  const gateReady = /^CN\d{2}[A-Z]\d$/.test(gateId);

  return (
    <div className="theme-app gate">
      <a className="skip-link" href="#noi-dung">Bỏ qua điều hướng</a>
      <header className="apptop">
        <div className="shell apptop__row">
          <Link to="/" className="apptop__brand" aria-label="FitLife Hub, trang chủ"><Wordmark size={20} /></Link>
          <AccountArea />
        </div>
      </header>

      <main id="noi-dung" className="shell appmain gate__main">
        <header className="pagehead">
          <p className="crumb"><Link to={HOME_BY_ROLE[user.role]}>Quay lại trang làm việc</Link></p>
          <p className="gate__kicker">Công cụ mô phỏng</p>
          <h1 className="page-title">Cửa kiểm soát</h1>
          <p className="pagehead__lead">Đóng vai thiết bị quẹt thẻ tại cửa để ghi nhận lượt vào và lượt ra của hội viên.</p>
        </header>

        {!enabled && <Notice tone="warning" title="Công cụ mô phỏng đang tắt">Công cụ này chỉ mở cho tài khoản huấn luyện viên hoặc quản lý khi người quản trị hệ thống đã bật.</Notice>}
        {enabled && session.mode === 'database' && (
          <Notice tone="warning" title="Thao tác ghi dữ liệu thật">Mỗi lượt check-in được chấp nhận sẽ được lưu lại và không hoàn tác được.</Notice>
        )}

        {enabled && options.isLoading && <LoadingBlock label="Đang tải danh sách chi nhánh" lines={3} />}
        <ErrorNotice error={options.error} onRetry={options.refetch} />

        {enabled && options.data && (
          <div className="gate__grid">
            <form className="gate__form" onSubmit={(e) => e.preventDefault()} aria-label="Thẻ và cửa">
              <label className="field">
                <span className="field__label">Mã hội viên</span>
                <input className="input" inputMode="numeric" autoComplete="off" value={effectiveMember} onChange={(e) => setMemberId(e.target.value.replace(/\D/g, '').slice(0, 10))} />
                <span className="field__hint">Mã in trên thẻ của hội viên cần quẹt.</span>
              </label>

              <fieldset className="gate__door">
                <legend className="field__label">Cửa</legend>
                <div className="gate__doorrow">
                  <label className="field">
                    <span className="label">Chi nhánh</span>
                    <select className="select" value={branchId} onChange={(e) => changeBranch(e.target.value)} disabled={options.data.branches.length === 0}>
                      {options.data.branches.length === 0 && <option value="">Không tải được danh bạ</option>}
                      {options.data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span className="label">Khu và cửa</span>
                    <select className="select" value={gateKey} onChange={(e) => { setGateKey(e.target.value); setManualGate(null); }} disabled={choices.length === 0}>
                      {choices.length === 0 && <option value={gateKey}>Chọn chi nhánh trước</option>}
                      {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </label>
                </div>
                <label className="field">
                  <span className="label">Mã cửa gửi đi</span>
                  <input className="input numeric gate__code" value={manualGate ?? composedGate} maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={(e) => setManualGate(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} aria-invalid={gateId !== '' && !gateReady} />
                  <span className="field__hint">Mã gồm mã chi nhánh, chữ cái đầu của khu và số thứ tự của cửa. Chi nhánh số lẻ không có khu Spa. Bạn có thể sửa trực tiếp; mã không tồn tại sẽ bị từ chối.</span>
                </label>
              </fieldset>

              <div className="gate__actions">
                <Button variant="primary" onClick={() => checkIn.mutate()} busy={checkIn.isPending} disabled={pending || !memberReady || !gateReady}>Check-in</Button>
                <Button variant="secondary" onClick={() => checkOut.mutate()} busy={checkOut.isPending} disabled={pending || !memberReady}>Check-out</Button>
              </div>
              <p className="supporting">Check-out không cần mã cửa: lượt đang mở gần nhất của hội viên sẽ được ghi giờ ra.</p>
            </form>

            <section className="gate__result" aria-live="polite" aria-label="Kết quả">
              <h2 className="section-title">Kết quả</h2>
              {!last.isSuccess && !last.error && <p className="gate__none">Chưa có thao tác nào trong phiên này.</p>}
              {last.isSuccess && <Notice tone="success" title={last === checkIn ? 'Cửa mở' : 'Đã ghi giờ ra'}>{last === checkIn ? 'Đã ghi nhận lượt vào.' : 'Đã đóng lượt đang mở gần nhất.'} Hội viên {last.data.data.memberId}{last.data.data.gateId ? `, cửa ${last.data.data.gateId}` : ''}.</Notice>}
              <ErrorNotice error={last.error} compact />

              {log.length > 0 && (
                <>
                  <h3 className="gate__sub">Nhật ký phiên này</h3>
                  <ol className="gate__log">
                    {log.map((entry) => (
                      <li key={entry.id}>
                        <span className="tabular supporting">{entry.at}</span>
                        <span className="gate__logaction">{entry.action} hội viên {entry.member}{entry.gate ? `, cửa ${entry.gate}` : ''}</span>
                        <span className={`tag tag--${entry.outcome === 'opened' || entry.outcome === 'closed' ? 'success' : entry.outcome === 'rejected' ? 'warning' : 'neutral'}`}>{OUTCOME[entry.outcome]}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="supporting">Giờ trong nhật ký là giờ trên thiết bị này, chỉ để theo dõi thứ tự thao tác.</p>
                </>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
