import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MembershipCard } from '../../components/MembershipCard.jsx';
import { TierProgress } from '../../components/TierProgress.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState, ErrorNotice, LoadingBlock } from '../../components/States.jsx';
import { useAppointments, useProfile } from '../../hooks/memberQueries.js';
import { formatDayMonth, relativeDay, weekdayName } from '../../lib/format.js';
import { PATHS } from '../../routes/paths.js';
import { PackageRow } from './PackageRow.jsx';
import { CancelDialog, RescheduleDialog } from './AppointmentDialogs.jsx';

function NextSession({ appointment, today, onCancel, onReschedule }) {
  return (
    <div className="nextup">
      <p className="nextup__when">
        <span className="nextup__day numeric">{weekdayName(appointment.date)} {formatDayMonth(appointment.date)}</span>
        <span className="nextup__time numeric">{appointment.time}</span>
      </p>
      <dl className="nextup__facts">
        {relativeDay(appointment.date, today) && <div><dt className="visually-hidden">Thời điểm</dt><dd><strong>{relativeDay(appointment.date, today)}</strong></dd></div>}
        <div><dt className="label">Chi nhánh</dt><dd>{appointment.branchName}</dd></div>
        <div><dt className="label">Huấn luyện viên</dt><dd>{appointment.trainerName}</dd></div>
      </dl>
      {appointment.hint.started ? (
        <p className="supporting">Đã qua giờ bắt đầu. Buổi tập chờ huấn luyện viên ghi nhận kết quả.</p>
      ) : (
        <div className="nextup__actions">
          <Button onClick={() => onReschedule(appointment)}>Đổi lịch</Button>
          <Button variant="quiet" tone="danger" onClick={() => onCancel(appointment)}>Hủy lịch</Button>
        </div>
      )}
    </div>
  );
}

export default function OverviewPage() {
  const profile = useProfile();
  const appointments = useAppointments();
  const [cancelling, setCancelling] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);

  useEffect(() => { document.title = 'Tổng quan · FitLife Hub'; }, []);

  if (profile.isLoading) return <LoadingBlock label="Đang tải thông tin hội viên" lines={4} />;
  if (profile.error) return <ErrorNotice error={profile.error} onRetry={profile.refetch} />;

  const { member, packages, clock } = profile.data;
  const today = clock.now.slice(0, 10);
  const givenName = member.name.trim().split(/\s+/).pop();
  const ptPackages = packages.filter((p) => p.isPT);
  const bookable = ptPackages.reduce((sum, p) => sum + (p.bookableSessions ?? 0), 0);
  const upcoming = appointments.data?.appointments ?? [];
  const next = upcoming[0];

  return (
    <div className="overview">
      <header className="overview__hello">
        <h1 className="page-title">Chào {givenName}</h1>
      </header>

      <section className="overview__identity" aria-label="Thẻ thành viên">
        <MembershipCard member={member} />
        <TierProgress member={member} />
      </section>

      <section className="overview__next" aria-labelledby="next-title">
        <h2 id="next-title" className="section-title">Buổi tập kế tiếp</h2>
        {appointments.isLoading && <LoadingBlock label="Đang tải lịch PT" lines={3} />}
        {appointments.error && <ErrorNotice error={appointments.error} onRetry={appointments.refetch} compact />}
        {appointments.data && (next ? (
          <>
            <NextSession appointment={next} today={today} onCancel={setCancelling} onReschedule={setRescheduling} />
            {upcoming.length > 1 && <p className="supporting"><Link className="morelink" to={PATHS.member.schedule}>Xem cả {upcoming.length} lịch sắp tới</Link></p>}
          </>
        ) : (
          <EmptyState title="Bạn chưa có lịch PT nào sắp tới" action={bookable > 0 ? <Button variant="primary" to={PATHS.member.booking}>Đặt lịch PT</Button> : null}>
            {ptPackages.length === 0 ? 'Bạn chưa có gói PT còn hạn. Gói PT được mua tại quầy của chi nhánh.' : bookable > 0 ? 'Chọn một suất trống của huấn luyện viên phụ trách gói của bạn.' : 'Gói PT của bạn không còn buổi nào có thể đặt.'}
          </EmptyState>
        ))}

        {ptPackages.length > 0 && next && (
          <div className="overview__book">
            <p><span className="numeric overview__count">{bookable}</span> buổi PT còn có thể đặt</p>
            {bookable > 0 && <Button variant="primary" to={PATHS.member.booking}>Đặt lịch PT</Button>}
          </div>
        )}
      </section>

      <section className="overview__packages" aria-labelledby="pkg-title">
        <div className="sectionhead">
          <h2 id="pkg-title" className="section-title">Gói còn hạn</h2>
          <Link className="morelink" to={PATHS.member.packages}>Xem chi tiết gói tập</Link>
        </div>
        {packages.length === 0 ? (
          <EmptyState title="Bạn không có gói nào còn hạn">Gói tập được mua và gia hạn tại quầy của chi nhánh.</EmptyState>
        ) : (
          <ul className="pkglist">{packages.map((pkg) => <PackageRow key={pkg.key} pkg={pkg} showAction={false} />)}</ul>
        )}
      </section>

      <CancelDialog appointment={cancelling} clockSource={appointments.data?.clock.source} onClose={() => setCancelling(null)} />
      <RescheduleDialog appointment={rescheduling} onClose={() => setRescheduling(null)} />
    </div>
  );
}
