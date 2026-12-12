import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { EmptyState, ErrorNotice, LoadingBlock } from '../../components/States.jsx';
import { useAppointments, useProfile } from '../../hooks/memberQueries.js';
import { formatDayMonth, relativeDay, weekdayName } from '../../lib/format.js';
import { PATHS } from '../../routes/paths.js';
import { CancelDialog, RescheduleDialog, CLOCK_SOURCE_LABEL } from './AppointmentDialogs.jsx';

export default function SchedulePage() {
  const appointments = useAppointments();
  const profile = useProfile();
  const [cancelling, setCancelling] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);

  useEffect(() => { document.title = 'Lịch PT · FitLife Hub'; }, []);

  const groups = useMemo(() => {
    const map = new Map();
    for (const item of appointments.data?.appointments ?? []) {
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date).push(item);
    }
    return [...map.entries()];
  }, [appointments.data]);

  const today = appointments.data?.clock.now.slice(0, 10);
  const ptPackages = profile.data?.packages.filter((p) => p.isPT) ?? [];
  const bookable = ptPackages.reduce((sum, p) => sum + (p.bookableSessions ?? 0), 0);

  return (
    <div className="page">
      <header className="pagehead pagehead--action">
        <div>
          <h1 className="page-title">Lịch PT</h1>
          <p className="pagehead__lead">Các buổi tập với huấn luyện viên đang ở trạng thái Đã đặt.</p>
        </div>
        {profile.data && (bookable > 0
          ? <Button variant="primary" to={PATHS.member.booking}>Đặt lịch PT</Button>
          : <p className="supporting pagehead__note">{ptPackages.length === 0 ? 'Bạn chưa có gói PT còn hạn.' : 'Gói PT của bạn không còn buổi nào có thể đặt.'}</p>)}
      </header>

      {appointments.isLoading && <LoadingBlock label="Đang tải lịch PT" lines={4} />}
      {appointments.error && <ErrorNotice error={appointments.error} onRetry={appointments.refetch} />}

      {appointments.data && groups.length === 0 && (
        <EmptyState title="Bạn chưa có lịch PT nào sắp tới" action={bookable > 0 ? <Button variant="primary" to={PATHS.member.booking}>Đặt lịch PT</Button> : null}>
          Lịch đã đặt sẽ hiện ở đây theo từng ngày.
        </EmptyState>
      )}

      {groups.length > 0 && (
        <>
          <ol className="agenda">
            {groups.map(([date, items]) => (
              <li key={date} className="agenda__day">
                <h2 className="agenda__date">
                  <span className="numeric">{weekdayName(date)} {formatDayMonth(date)}</span>
                  {relativeDay(date, today) && <span className="tag tag--neutral">{relativeDay(date, today)}</span>}
                </h2>
                <ul className="agenda__items">
                  {items.map((item) => (
                    <li key={item.id} className="session">
                      <p className="session__time numeric">{item.time}</p>
                      <div className="session__info">
                        <p className="session__place">{item.branchName}</p>
                        <p className="supporting">Huấn luyện viên {item.trainerName}</p>
                        {item.hint.started && <p className="session__hint">Đã qua giờ bắt đầu, chờ huấn luyện viên ghi nhận kết quả.</p>}
                        {!item.hint.started && !item.hint.changeWindowOpen && <p className="session__hint">Còn dưới 12 giờ: yêu cầu đổi hoặc hủy có thể không được chấp nhận.</p>}
                      </div>
                      {!item.hint.started && (
                        <div className="session__actions">
                          <Button size="sm" onClick={() => setRescheduling(item)}>Đổi lịch</Button>
                          <Button size="sm" variant="quiet" tone="danger" onClick={() => setCancelling(item)}>Hủy lịch</Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p className="supporting page__foot">
            Hội viên đổi hoặc hủy lịch khi còn ít nhất 12 giờ trước giờ tập. Các gợi ý về thời gian tính theo {CLOCK_SOURCE_LABEL[appointments.data.clock.source]}; hệ thống kiểm tra lại khi bạn gửi yêu cầu.
          </p>
        </>
      )}

      <CancelDialog appointment={cancelling} clockSource={appointments.data?.clock.source} onClose={() => setCancelling(null)} />
      <RescheduleDialog appointment={rescheduling} onClose={() => setRescheduling(null)} />
    </div>
  );
}
