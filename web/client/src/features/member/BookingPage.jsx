import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/Button.jsx';
import { EmptyState, ErrorNotice, LoadingBlock, Notice } from '../../components/States.jsx';
import { SlotPicker } from '../../components/SlotPicker.jsx';
import { useBookAppointment, useProfile, useSlots } from '../../hooks/memberQueries.js';
import { formatDate, formatDayMonth, formatLongDate, weekdayShort } from '../../lib/format.js';
import { PATHS } from '../../routes/paths.js';

/**
 * Luồng đặt lịch PT: chọn gói PT, chọn ngày, chọn giờ, xem lại, xác nhận, nhận kết quả từ Stored Procedure.
 * Hội viên không nhập mã kỹ thuật và không chọn huấn luyện viên hay chi nhánh: cả hai do gói và suất quyết định.
 */
/**
 * Thanh xác nhận cố định ở đáy. Đo chiều cao thật để chừa chỗ cho nội dung phía trên
 * và để nút Inspector (nếu bật) không che thanh này.
 */
function ConfirmBar({ children }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const apply = () => {
      const h = Math.round(node.getBoundingClientRect().height);
      setHeight(h);
      document.documentElement.style.setProperty('--dock-lift', `${h}px`);
    };
    apply();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(apply) : null;
    observer?.observe(node);
    return () => {
      observer?.disconnect();
      document.documentElement.style.removeProperty('--dock-lift');
    };
  }, []);
  return (
    <>
      <div aria-hidden="true" style={{ height }} />
      <aside ref={ref} className="confirmbar" aria-label="Xem lại buổi tập">{children}</aside>
    </>
  );
}

export default function BookingPage() {
  const [params, setParams] = useSearchParams();
  const profile = useProfile();
  const book = useBookAppointment();
  const [choice, setChoice] = useState({ date: null, slot: null });
  const [done, setDone] = useState(null);

  useEffect(() => { document.title = 'Đặt lịch PT · FitLife Hub'; }, []);

  const ptPackages = profile.data?.packages.filter((p) => p.isPT) ?? [];
  const requested = params.get('goi');
  const selectedKey = ptPackages.find((p) => p.key === requested)?.key ?? (ptPackages.length === 1 ? ptPackages[0].key : null);
  const selected = ptPackages.find((p) => p.key === selectedKey) ?? null;
  const canBook = selected && (selected.bookableSessions ?? 0) > 0;
  const slots = useSlots(canBook ? selectedKey : null);

  const choosePackage = (key) => {
    setParams({ goi: key }, { replace: true });
    setChoice({ date: null, slot: null });
    book.reset();
  };

  const confirm = () => {
    if (!choice.slot || book.isPending) return; // chặn gửi lặp khi yêu cầu chưa xong
    const slot = choice.slot;
    book.mutate({ package: selectedKey, date: slot.date, time: slot.startTime }, {
      onSuccess: () => { setDone({ slot, packageName: selected.name }); setChoice({ date: null, slot: null }); },
      onError: () => setChoice({ date: choice.date, slot: null }),
    });
  };

  if (profile.isLoading) return <LoadingBlock label="Đang tải gói PT" lines={4} />;
  if (profile.error) return <ErrorNotice error={profile.error} onRetry={profile.refetch} />;

  if (done) {
    return (
      <div className="page booking">
        <div className="booked" role="status">
          <p className="booked__label">Đã đặt lịch PT</p>
          <p className="booked__when"><span className="numeric">{formatLongDate(done.slot.date)}</span><span className="numeric">{done.slot.startTime} đến {done.slot.endTime}</span></p>
          <p>{done.slot.branchName ?? `Chi nhánh ${done.slot.branchId}`}, gói {done.packageName}. Tên huấn luyện viên hiển thị trong lịch PT của bạn.</p>
          <div className="booked__actions">
            <Button variant="primary" to={PATHS.member.schedule}>Xem lịch PT</Button>
            <Button onClick={() => { setDone(null); book.reset(); }}>Đặt thêm buổi khác</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page booking">
      <header className="pagehead">
        <p className="crumb"><Link to={PATHS.member.schedule}>Lịch PT</Link></p>
        <h1 className="page-title">Đặt lịch PT</h1>
      </header>

      {ptPackages.length === 0 ? (
        <EmptyState title="Bạn chưa có gói PT còn hạn">Gói PT được mua tại quầy của chi nhánh. Khi có gói, bạn đặt lịch với huấn luyện viên phụ trách gói tại đây.</EmptyState>
      ) : (
        <>
          <section className="step" aria-labelledby="step-package">
            <h2 id="step-package" className="section-title">Gói PT</h2>
            <div className="pkgchoice" role="radiogroup" aria-labelledby="step-package">
              {ptPackages.map((pkg) => {
                const exhausted = (pkg.bookableSessions ?? 0) <= 0;
                return (
                  <button key={pkg.key} type="button" role="radio" aria-checked={pkg.key === selectedKey} className={`pkgopt ${pkg.key === selectedKey ? 'is-selected' : ''}`} onClick={() => choosePackage(pkg.key)}>
                    <span className="pkgopt__name">{pkg.name}</span>
                    <span className="supporting">Hết hạn {formatDate(pkg.endDate)}</span>
                    <span className="pkgopt__count">{exhausted ? 'Không còn buổi nào có thể đặt' : <><span className="numeric">{pkg.bookableSessions}</span> buổi còn có thể đặt</>}</span>
                  </button>
                );
              })}
            </div>
            {!selected && <p className="supporting">Chọn gói PT bạn muốn dùng cho buổi tập này.</p>}
            {selected && !canBook && <Notice tone="warning">Gói {selected.name} không còn buổi nào có thể đặt.</Notice>}
          </section>

          {canBook && (
            <section className="step" aria-labelledby="step-slot">
              <h2 id="step-slot" className="section-title">Ngày và giờ</h2>
              <p className="supporting">Suất trống của huấn luyện viên phụ trách gói trong 14 ngày tới, cách hiện tại ít nhất 2 giờ.</p>
              {slots.isLoading && <LoadingBlock label="Đang tải suất trống" lines={3} />}
              {slots.error && <ErrorNotice error={slots.error} onRetry={slots.refetch} compact />}
              {slots.data && (slots.data.slots.length === 0 ? (
                <EmptyState title="Không còn suất trống trong 14 ngày tới" action={<Button onClick={() => slots.refetch()} busy={slots.isFetching}>Tải lại suất trống</Button>}>
                  Huấn luyện viên phụ trách gói này chưa có khung giờ trống phù hợp.
                </EmptyState>
              ) : (
                <SlotPicker slots={slots.data.slots} today={profile.data.clock.now.slice(0, 10)} value={choice} onChange={(next) => { setChoice(next); book.reset(); }} />
              ))}
            </section>
          )}

          {book.error && (
            <div className="step">
              <ErrorNotice error={book.error} />
              <Button onClick={() => { book.reset(); slots.refetch(); }}>Tải lại suất trống</Button>
            </div>
          )}

          {choice.slot && (
            <ConfirmBar>
              <div className="confirmbar__info">
                <p className="confirmbar__when">
                  <span className="numeric confirmbar__long">{formatLongDate(choice.slot.date)}</span>
                  <span className="numeric confirmbar__short">{weekdayShort(choice.slot.date)} {formatDayMonth(choice.slot.date)}</span>
                  <span className="numeric">{choice.slot.startTime} đến {choice.slot.endTime}</span>
                </p>
                <p className="supporting">{choice.slot.branchName ?? `Chi nhánh ${choice.slot.branchId}`}<span className="confirmbar__long">, gói {selected.name}, với huấn luyện viên phụ trách gói</span></p>
              </div>
              <Button variant="primary" onClick={confirm} busy={book.isPending} aria-label="Xác nhận đặt lịch"><span className="confirmbar__short">Xác nhận</span><span className="confirmbar__long">Xác nhận đặt lịch</span></Button>
            </ConfirmBar>
          )}
        </>
      )}
    </div>
  );
}
