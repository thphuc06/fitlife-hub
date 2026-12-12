import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../components/Button.jsx';
import { Dialog } from '../../components/Dialog.jsx';
import { DateField } from '../../components/DateField.jsx';
import { ErrorNotice, LoadingBlock, Notice, StatusTag } from '../../components/States.jsx';
import { useToast } from '../../components/Toast.jsx';
import { useRecordResult, useTrainerCancel, useTrainerDay, useTrainerWeek } from '../../hooks/trainerQueries.js';
import { addDays, formatDayMonth, formatLongDate, mondayOf, weekdayName, weekdayShort } from '../../lib/format.js';
import { Segmented } from '../management/reports/shared.jsx';
import { CLOCK_SOURCE_LABEL } from '../member/AppointmentDialogs.jsx';

const RESULTS = {
  completed: {
    label: 'Đã hoàn thành',
    conditions: ['Đã tới giờ bắt đầu của buổi tập', 'Hội viên có lượt check-in tại chi nhánh này trong ngày tập, giờ vào không muộn hơn 15 phút sau giờ bắt đầu', 'Lượt check-in đó chưa có giờ ra, hoặc giờ ra không sớm hơn giờ kết thúc buổi tập'],
  },
  absent: { label: 'Vắng mặt', conditions: ['Đã qua giờ bắt đầu ít nhất 15 phút'] },
};

function ResultDialog({ session, clockSource, onClose }) {
  const record = useRecordResult();
  const toast = useToast();
  const [choice, setChoice] = useState(null);
  if (!session) return null;

  const clockLabel = CLOCK_SOURCE_LABEL[clockSource] ?? 'giờ hệ thống';
  const tooEarly = choice === 'completed' ? !session.hint.started : choice === 'absent' ? !session.hint.absentWindowOpen : false;
  const confirm = () => record.mutate({ id: session.id, result: choice }, {
    onSuccess: () => {
      toast.notify({ tone: 'success', title: `Đã ghi ${RESULTS[choice].label}`, body: `${session.memberName}, ${session.startTime} ngày ${formatDayMonth(session.date)}` });
      onClose();
    },
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title="Ghi nhận kết quả buổi tập"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={record.isPending}>Để sau</Button>
          <Button variant="primary" onClick={confirm} busy={record.isPending} disabled={!choice}>{choice ? `Ghi ${RESULTS[choice].label}` : 'Chọn một kết quả'}</Button>
        </>
      )}
    >
      <dl className="summary">
        <div><dt className="label">Hội viên</dt><dd>{session.memberName}</dd></div>
        <div><dt className="label">Giờ tập</dt><dd className="numeric summary__time">{session.startTime} đến {session.endTime}</dd></div>
        <div><dt className="label">Ngày tập</dt><dd>{formatLongDate(session.date)}</dd></div>
        <div><dt className="label">Chi nhánh</dt><dd>{session.branchName ?? session.branchId}</dd></div>
      </dl>

      <fieldset className="choices">
        <legend className="field__label">Kết quả</legend>
        <div className="choices__row" role="radiogroup" aria-label="Kết quả buổi tập">
          {Object.entries(RESULTS).map(([key, r]) => (
            <button key={key} type="button" role="radio" aria-checked={choice === key} className={`choice ${choice === key ? 'is-selected' : ''}`} onClick={() => { setChoice(key); record.reset(); }}>{r.label}</button>
          ))}
        </div>
      </fieldset>

      {/* Khi đã có thông báo từ chối, thông báo đó liệt kê lại điều kiện: không lặp danh sách hai lần. */}
      {choice && !record.error && (
        <div>
          <p className="label">Hệ thống chỉ chấp nhận khi</p>
          <ul className="conditions">{RESULTS[choice].conditions.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      )}
      {choice && tooEarly && !record.error && (
        <Notice tone="warning">Theo {clockLabel}, {choice === 'completed' ? 'buổi tập chưa tới giờ bắt đầu' : 'buổi tập chưa qua giờ bắt đầu 15 phút'}. Yêu cầu có thể không được chấp nhận.</Notice>
      )}
      {!record.error && <p className="supporting">Kết quả đã ghi không sửa lại được. Điều kiện check-in của hội viên được kiểm tra khi bạn xác nhận.</p>}
      <ErrorNotice error={record.error} compact />
    </Dialog>
  );
}

function CancelDialog({ session, onClose }) {
  const cancellation = useTrainerCancel();
  const toast = useToast();
  const close = () => { if (!cancellation.isPending) onClose(); };
  const confirm = () => cancellation.mutate({ id: session.id, date: session.date }, {
    onSuccess: () => {
      toast.notify({ tone: 'success', title: 'Đã hủy lịch PT', body: `${session.memberName}, ${session.startTime} ngày ${formatDayMonth(session.date)}` });
      onClose();
    },
  });
  return (
    <Dialog open onClose={close} title="Hủy lịch PT" footer={<>
      <Button variant="secondary" onClick={close} disabled={cancellation.isPending}>Giữ lịch</Button>
      <Button variant="primary" tone="danger" onClick={confirm} busy={cancellation.isPending}>Xác nhận hủy</Button>
    </>}>
      <dl className="summary">
        <div><dt className="label">Hội viên</dt><dd>{session.memberName}</dd></div>
        <div><dt className="label">Ngày tập</dt><dd>{formatLongDate(session.date)}</dd></div>
        <div><dt className="label">Giờ tập</dt><dd className="numeric summary__time">{session.startTime} đến {session.endTime}</dd></div>
        <div><dt className="label">Chi nhánh</dt><dd>{session.branchName ?? session.branchId}</dd></div>
      </dl>
      {session.hint.lateCancellation && <Notice tone="warning">Lịch này sẽ được ghi nhận là hủy muộn trong báo cáo hiệu suất.</Notice>}
      <p className="supporting">Buổi tập sẽ được trả lại vào gói của hội viên. Khung giờ này không mở lại để hội viên khác đặt.</p>
      <ErrorNotice error={cancellation.error} compact />
    </Dialog>
  );
}

function SessionAction({ session, onRecord, onCancel }) {
  if (!session.hint.awaitingResult) return null;
  if (!session.hint.started) return <Button size="sm" variant="quiet" tone="danger" onClick={() => onCancel(session)} aria-label={`Hủy lịch buổi ${session.startTime} của ${session.memberName}`}>Hủy lịch</Button>;
  return <Button size="sm" variant="primary" onClick={() => onRecord(session)} aria-label={`Ghi kết quả buổi ${session.startTime} của ${session.memberName}`}>Ghi kết quả</Button>;
}

/** Ngày không có buổi dạy: nêu rõ và đưa ngay các lối đi tiếp, thay vì một dòng chữ giữa khoảng trống. */
function EmptyDay({ isToday, onWeek, onNextDay, onToday }) {
  return (
    <div className="tempty">
      <p className="tempty__title">Không có buổi dạy nào trong ngày này</p>
      <p className="tempty__body">Các buổi hội viên đặt với bạn sẽ hiện ở đây.</p>
      <div className="tempty__actions">
        <Button variant="primary" onClick={onWeek}>Xem lịch cả tuần</Button>
        <Button variant="secondary" onClick={onNextDay}>Sang hôm sau</Button>
        {!isToday && <Button variant="quiet" onClick={onToday}>Về hôm nay</Button>}
      </div>
    </div>
  );
}

function DayView({ date, isToday, onRecord, onCancel, onWeek, onNextDay, onToday }) {
  const day = useTrainerDay(date);
  if (day.isLoading) return <LoadingBlock label="Đang tải lịch dạy" lines={4} />;
  if (day.error) return <ErrorNotice error={day.error} onRetry={day.refetch} />;
  const { sessions } = day.data;
  if (sessions.length === 0) return <EmptyDay isToday={isToday} onWeek={onWeek} onNextDay={onNextDay} onToday={onToday} />;

  const waiting = sessions.filter((s) => s.hint.awaitingResult && s.hint.started);
  const done = sessions.filter((s) => !s.hint.awaitingResult);
  // Buổi kế tiếp chỉ có nghĩa khi đang xem hôm nay: buổi đầu tiên còn chờ và chưa tới giờ.
  const next = isToday ? sessions.find((s) => s.hint.awaitingResult && !s.hint.started) ?? null : null;
  const stateOf = (s) => (!s.hint.awaitingResult ? 'done' : s.hint.started ? 'waiting' : s.id === next?.id ? 'next' : 'upcoming');

  return (
    <>
      <dl className="tstats">
        <div><dt>Buổi trong ngày</dt><dd className="numeric">{sessions.length}</dd></div>
        <div className={waiting.length > 0 ? 'is-attention' : undefined}><dt>Cần ghi kết quả</dt><dd className="numeric">{waiting.length}</dd></div>
        <div><dt>Đã có kết quả</dt><dd className="numeric">{done.length}</dd></div>
        {next && <div><dt>Buổi kế tiếp</dt><dd className="numeric">{next.startTime}</dd></div>}
      </dl>
      <ol className="tagenda">
        {sessions.map((s) => {
          const state = stateOf(s);
          return (
            <li key={s.id} className={`tagenda__row is-${state}`}>
              <p className="tagenda__time"><span className="numeric">{s.startTime}</span><span className="supporting">đến {s.endTime}</span></p>
              <div className="tagenda__who">
                {state === 'next' && <p className="tagenda__flag">Buổi kế tiếp</p>}
                {state === 'waiting' && <p className="tagenda__flag tagenda__flag--attention">Cần ghi kết quả</p>}
                <p className="tagenda__name">{s.memberName}</p>
                <p className="supporting">Mã hội viên {s.memberId}, {s.branchName ?? `chi nhánh ${s.branchId}`}</p>
              </div>
              <div className="tagenda__state"><StatusTag status={s.status} /></div>
              <div className="tagenda__action"><SessionAction session={s} onRecord={(session) => onRecord(session, day.data.clock.source)} onCancel={onCancel} /></div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

function WeekView({ start, today, onRecord, onCancel, onOpenDay }) {
  const week = useTrainerWeek(start);
  if (week.isLoading) return <LoadingBlock label="Đang tải lịch tuần" lines={5} />;
  if (week.error) return <ErrorNotice error={week.error} onRetry={week.refetch} />;
  const { days, clock } = week.data;
  const total = days.reduce((sum, d) => sum + d.sessions.length, 0);
  const waiting = days.reduce((sum, d) => sum + d.sessions.filter((s) => s.hint.awaitingResult && s.hint.started).length, 0);
  const todayDate = today ?? clock.now.slice(0, 10);

  return (
    <>
      <dl className="tstats">
        <div><dt>Buổi trong tuần</dt><dd className="numeric">{total}</dd></div>
        <div className={waiting > 0 ? 'is-attention' : undefined}><dt>Cần ghi kết quả</dt><dd className="numeric">{waiting}</dd></div>
      </dl>
      <ol className="tweek">
        {days.map((d) => (
          <li key={d.date} className={`tweek__day ${d.date === todayDate ? 'is-today' : ''}`}>
            <button type="button" className="tweek__head" onClick={() => onOpenDay(d.date)} aria-label={`Mở lịch ngày ${weekdayName(d.date)} ${formatDayMonth(d.date)}`}>
              <span className="tweek__dow">{weekdayShort(d.date)}</span>
              <span className="numeric tweek__date">{formatDayMonth(d.date)}</span>
              {d.date === todayDate && <span className="tag tag--neutral">Hôm nay</span>}
            </button>
            {d.failed && <p className="tweek__fail">Không tải được ngày này. <button type="button" className="btn btn--quiet btn--sm" onClick={() => week.refetch()}>Thử lại</button></p>}
            {!d.failed && d.sessions.length === 0 && <p className="tweek__none">Không có buổi</p>}
            {d.sessions.map((s) => {
              const actionable = s.hint.awaitingResult && s.hint.started;
              const body = (
                <>
                  <span className="numeric tweek__time">{s.startTime}</span>
                  <span className="tweek__name">{s.memberName}</span>
                  <StatusTag status={s.status} />
                </>
              );
              return actionable
                ? <button key={s.id} type="button" className="tweek__session is-actionable" onClick={() => onRecord(s, clock.source)} aria-label={`Ghi kết quả buổi ${s.startTime} của ${s.memberName}`}>{body}<span className="tweek__cta">Ghi kết quả</span></button>
                : <div key={s.id} className={`tweek__session ${s.hint.awaitingResult ? '' : 'is-done'}`}>{body}{s.hint.canCancel && <Button className="tweek__cancel" size="sm" variant="quiet" tone="danger" onClick={() => onCancel(s)} aria-label={`Hủy lịch buổi ${s.startTime} của ${s.memberName}`}>Hủy lịch</Button>}</div>;
            })}
          </li>
        ))}
      </ol>
    </>
  );
}

export default function TrainerSchedulePage() {
  const [params, setParams] = useSearchParams();
  const [recording, setRecording] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const todayQuery = useTrainerDay(null);
  const today = todayQuery.data?.date ?? null;
  const mode = params.get('che-do') === 'tuan' ? 'tuan' : 'ngay';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get('ngay') ?? '') ? params.get('ngay') : today;
  useEffect(() => { document.title = 'Lịch dạy · FitLife Hub'; }, []);

  const go = (next) => setParams({ ...(next.mode === 'tuan' ? { 'che-do': 'tuan' } : {}), ...(next.date && next.date !== today ? { ngay: next.date } : {}) }, { replace: true });
  const step = mode === 'tuan' ? 7 : 1;
  const record = (session, clockSource) => setRecording({ session, clockSource });
  const weekStart = date ? mondayOf(date) : null;

  return (
    <div className="page tpage">
      <header className="thead">
        <div>
          <h1 className="thead__title">Lịch dạy</h1>
          {date && (
            <p className="thead__date">
              {mode === 'tuan' ? `Tuần ${formatDayMonth(weekStart)} đến ${formatDayMonth(addDays(weekStart, 6))}` : formatLongDate(date)}
              {mode === 'ngay' && date === today && <span className="tag tag--neutral">Hôm nay</span>}
            </p>
          )}
        </div>
        {date && <Segmented label="Chế độ xem" value={mode} onChange={(value) => go({ mode: value, date })} options={[{ value: 'ngay', label: 'Ngày' }, { value: 'tuan', label: 'Tuần' }]} />}
      </header>

      {todayQuery.isLoading && !date && <LoadingBlock label="Đang tải lịch dạy" lines={4} />}
      {todayQuery.error && !date && <ErrorNotice error={todayQuery.error} onRetry={todayQuery.refetch} />}

      {date && (
        <>
          <div className="tnav">
            <div className="tnav__steps">
              <Button size="sm" onClick={() => go({ mode, date: addDays(date, -step) })}>{mode === 'tuan' ? 'Tuần trước' : 'Hôm trước'}</Button>
              <Button size="sm" onClick={() => go({ mode, date: addDays(date, step) })}>{mode === 'tuan' ? 'Tuần sau' : 'Hôm sau'}</Button>
              {date !== today && today && <Button size="sm" variant="quiet" onClick={() => go({ mode, date: today })}>Về hôm nay</Button>}
            </div>
            <DateField label="Chọn ngày" hideLabel value={date} onChange={(value) => go({ mode, date: value })} />
          </div>

          {mode === 'ngay'
            ? <DayView date={date === today ? null : date} isToday={date === today} onRecord={record} onCancel={setCancelling} onWeek={() => go({ mode: 'tuan', date })} onNextDay={() => go({ mode, date: addDays(date, 1) })} onToday={() => go({ mode, date: today })} />
            : <WeekView start={weekStart} today={today} onRecord={record} onCancel={setCancelling} onOpenDay={(d) => go({ mode: 'ngay', date: d })} />}
        </>
      )}

      {cancelling && <CancelDialog key={cancelling.id} session={cancelling} onClose={() => setCancelling(null)} />}
      <ResultDialog key={recording?.session.id ?? 'none'} session={recording?.session ?? null} clockSource={recording?.clockSource} onClose={() => setRecording(null)} />
    </div>
  );
}
