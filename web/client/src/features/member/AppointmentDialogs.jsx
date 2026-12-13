import { useState } from 'react';
import { Dialog } from '../../components/Dialog.jsx';
import { Button } from '../../components/Button.jsx';
import { ErrorNotice, LoadingBlock, Notice } from '../../components/States.jsx';
import { SlotPicker } from '../../components/SlotPicker.jsx';
import { useToast } from '../../components/Toast.jsx';
import { useCancelAppointment, useRescheduleAppointment, useRescheduleOptions } from '../../hooks/memberQueries.js';
import { formatLongDate } from '../../lib/format.js';

// Lời nhắc về thời gian trên giao diện chỉ nói "giờ hệ thống"; nguồn đồng hồ cụ thể nằm trong Performance Inspector và tài liệu kỹ thuật.
// Khi backend không đọc được đồng hồ của cơ sở dữ liệu, lời nhắc ghi rõ đó là giờ ước lượng.
export const CLOCK_SOURCE_LABEL = {
  sqlserver: 'giờ hệ thống',
  fixture: 'giờ hệ thống',
  backend: 'giờ ước lượng của hệ thống',
};

function AppointmentSummary({ appointment }) {
  return (
    <dl className="summary">
      <div><dt className="label">Ngày tập</dt><dd>{formatLongDate(appointment.date)}</dd></div>
      <div><dt className="label">Giờ bắt đầu</dt><dd className="numeric summary__time">{appointment.time}</dd></div>
      <div><dt className="label">Chi nhánh</dt><dd>{appointment.branchName}</dd></div>
      <div><dt className="label">Huấn luyện viên</dt><dd>{appointment.trainerName}</dd></div>
    </dl>
  );
}

export function CancelDialog({ appointment, clockSource, onClose }) {
  const cancel = useCancelAppointment();
  const toast = useToast();
  if (!appointment) return null;

  const confirm = () => cancel.mutate(appointment.id, {
    onSuccess: () => {
      toast.notify({ tone: 'success', title: 'Đã hủy lịch PT', body: `${formatLongDate(appointment.date)}, ${appointment.time}` });
      onClose();
    },
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title="Hủy lịch PT"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={cancel.isPending}>Giữ lịch</Button>
          <Button variant="primary" onClick={confirm} busy={cancel.isPending}>Hủy lịch này</Button>
        </>
      )}
    >
      <AppointmentSummary appointment={appointment} />
      <p>Hội viên được hủy lịch khi còn ít nhất 12 giờ trước giờ tập. Hệ thống kiểm tra điều kiện này khi bạn xác nhận. Suất đã hủy được trả lại cho hội viên khác.</p>
      {!appointment.hint.changeWindowOpen && !cancel.error && (
        <Notice tone="warning">Theo {CLOCK_SOURCE_LABEL[clockSource] ?? 'giờ hệ thống'}, buổi tập này còn dưới 12 giờ. Yêu cầu hủy có thể không được chấp nhận.</Notice>
      )}
      <ErrorNotice error={cancel.error} compact />
    </Dialog>
  );
}

export function RescheduleDialog({ appointment, onClose }) {
  const options = useRescheduleOptions(appointment?.id);
  const reschedule = useRescheduleAppointment();
  const toast = useToast();
  const [choice, setChoice] = useState({ date: null, slot: null });
  const [wish, setWish] = useState({ date: '', time: '' });
  if (!appointment) return null;

  const data = options.data;
  const verified = data?.mode === 'verified';
  const target = verified ? (choice.slot ? { date: choice.slot.date, time: choice.slot.startTime } : null) : (wish.date && wish.time ? { date: wish.date, time: wish.time.slice(0, 5) } : null);

  const confirm = () => reschedule.mutate({ id: appointment.id, ...target }, {
    onSuccess: () => {
      toast.notify({ tone: 'success', title: 'Đã đổi lịch PT', body: `Lịch mới: ${formatLongDate(target.date)}, ${target.time}` });
      onClose();
    },
  });

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title="Đổi lịch PT"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={reschedule.isPending}>Giữ lịch hiện tại</Button>
          <Button variant="primary" onClick={confirm} busy={reschedule.isPending} disabled={!target}>
            {verified ? 'Đổi sang suất này' : 'Gửi yêu cầu đổi lịch'}
          </Button>
        </>
      )}
    >
      <div>
        <p className="label">Lịch hiện tại</p>
        <p className="summary__line">{formatLongDate(appointment.date)}, {appointment.time} tại {appointment.branchName}</p>
      </div>

      {options.isLoading && <LoadingBlock label="Đang tìm suất trống" />}
      <ErrorNotice error={options.error} onRetry={options.refetch} compact />

      {data && !data.appointment.hint.changeWindowOpen && !reschedule.error && (
        <Notice tone="warning">Theo {CLOCK_SOURCE_LABEL[data.clock.source]}, buổi tập này còn dưới 12 giờ. Yêu cầu đổi lịch có thể không được chấp nhận.</Notice>
      )}

      {verified && (
        data.slots.length > 0 ? (
          <>
            <p className="supporting">Suất trống của huấn luyện viên phụ trách gói {data.package.name} trong 14 ngày tới.</p>
            <SlotPicker slots={data.slots} today={data.clock.now.slice(0, 10)} value={choice} onChange={setChoice} />
            {choice.slot && <p className="summary__line">Lịch mới: {formatLongDate(choice.slot.date)}, {choice.slot.startTime} đến {choice.slot.endTime}{choice.slot.branchName ? ` tại ${choice.slot.branchName}` : ''}</p>}
          </>
        ) : (
          <Notice tone="info" title="Không còn suất trống">Huấn luyện viên phụ trách gói {data.package.name} không còn suất trống trong 14 ngày tới.</Notice>
        )
      )}

      {data && !verified && (
        <>
          <Notice tone="info" title="Chưa liệt kê được suất trống cho lịch này">
            {data.reason === 'multiple_candidate_packages'
              ? `Bạn có ${data.candidateCount} gói PT cùng hiệu lực vào ngày tập, và dữ liệu hiện có không cho biết lịch này thuộc gói nào.`
              : 'Dữ liệu hiện có không cho biết lịch này thuộc gói PT nào.'}
            {' '}Hãy gửi ngày giờ bạn muốn đổi sang. Suất mới <strong>chưa được kiểm tra trước</strong>: hệ thống sẽ kiểm tra khi bạn gửi, và nếu không hợp lệ thì lịch hiện tại được giữ nguyên.
          </Notice>
          <div className="wish">
            <label className="field">
              <span className="field__label">Ngày muốn đổi sang</span>
              <input className="input" type="date" min={data.dateRange.min} max={data.dateRange.max} value={wish.date} onChange={(e) => setWish({ ...wish, date: e.target.value })} />
            </label>
            <label className="field">
              <span className="field__label">Giờ bắt đầu</span>
              <input className="input" type="time" step="3600" value={wish.time} onChange={(e) => setWish({ ...wish, time: e.target.value })} />
              <span className="field__hint">Nhập đúng giờ bắt đầu của một khung tập, ví dụ 07:00.</span>
            </label>
          </div>
        </>
      )}

      <ErrorNotice error={reschedule.error} compact />
    </Dialog>
  );
}
