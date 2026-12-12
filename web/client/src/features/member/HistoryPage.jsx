import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../components/Button.jsx';
import { Dialog } from '../../components/Dialog.jsx';
import { EmptyState, ErrorNotice, LoadingBlock, StatusTag } from '../../components/States.jsx';
import { useToast } from '../../components/Toast.jsx';
import { useCheckIns, useHistory, useReviewSession } from '../../hooks/memberQueries.js';
import { formatDate, formatTime, weekdayName } from '../../lib/format.js';

const SCORE_LABELS = { 1: 'Chưa hài lòng', 2: 'Cần cải thiện', 3: 'Ổn', 4: 'Tốt', 5: 'Rất tốt' };

function ReviewDialog({ session, onClose }) {
  const review = useReviewSession();
  const toast = useToast();
  const [score, setScore] = useState(null);
  const [comment, setComment] = useState('');
  if (!session) return null;

  const submit = () => review.mutate({ id: session.id, score, comment: comment.trim() || null }, {
    onSuccess: () => { toast.notify({ tone: 'success', title: 'Đã ghi nhận đánh giá', body: `${score}/5 cho buổi ngày ${formatDate(session.date)}` }); onClose(); },
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title="Đánh giá buổi PT"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={review.isPending}>Để sau</Button>
          <Button variant="primary" onClick={submit} busy={review.isPending} disabled={!score}>Gửi đánh giá</Button>
        </>
      )}
    >
      <p>{weekdayName(session.date)}, {formatDate(session.date)} lúc {session.time}, với huấn luyện viên {session.trainerName}.</p>
      <fieldset className="scores">
        <legend className="field__label">Điểm của bạn</legend>
        <div className="scores__row" role="radiogroup" aria-label="Điểm từ 1 đến 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={score === n} aria-label={`${n} điểm: ${SCORE_LABELS[n]}`} className={`score ${score === n ? 'is-selected' : ''}`} onClick={() => setScore(n)}>
              <span className="numeric">{n}</span>
            </button>
          ))}
        </div>
        <p className="supporting" aria-live="polite">{score ? SCORE_LABELS[score] : '1 là chưa hài lòng, 5 là rất tốt.'}</p>
      </fieldset>
      <label className="field">
        <span className="field__label">Nhận xét (không bắt buộc)</span>
        <textarea className="textarea" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
        <span className="field__hint">{comment.length}/500 ký tự</span>
      </label>
      <p className="supporting">Mỗi buổi chỉ đánh giá một lần, trong vòng 7 ngày kể từ ngày tập, và không sửa lại được.</p>
      <ErrorNotice error={review.error} compact />
    </Dialog>
  );
}

function Rating({ value }) {
  return (
    <span className="rating" aria-label={`Đã đánh giá ${value} trên 5`}>
      <span className="numeric">{value}/5</span>
      <span className="rating__pips" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= value ? 'is-on' : ''} />)}</span>
    </span>
  );
}

function SessionsTab() {
  const history = useHistory();
  const [reviewing, setReviewing] = useState(null);

  if (history.isLoading) return <LoadingBlock label="Đang tải lịch sử buổi PT" lines={5} />;
  if (history.error) return <ErrorNotice error={history.error} onRetry={history.refetch} />;
  const sessions = history.data.sessions;
  if (sessions.length === 0) return <EmptyState title="Chưa có buổi PT nào trong lịch sử">Các buổi đã hoàn thành, vắng mặt hoặc đã hủy sẽ hiện ở đây.</EmptyState>;

  return (
    <>
      <table className="datatable datatable--compact">
        <thead>
          <tr><th scope="col">Ngày tập</th><th scope="col">Giờ</th><th scope="col">Chi nhánh</th><th scope="col">Huấn luyện viên</th><th scope="col">Kết quả</th><th scope="col">Đánh giá</th></tr>
        </thead>
        <tbody>
          {sessions.map((s) => (
            <tr key={s.id}>
              <th scope="row" className="tabular row-lead">{formatDate(s.date)}<span className="only-narrow">, {s.time}</span></th>
              <td className="tabular hide-narrow">{s.time}</td>
              <td className="row-meta">{s.branchName}<span className="only-narrow">, huấn luyện viên {s.trainerName}</span></td>
              <td className="hide-narrow">{s.trainerName}</td>
              <td className="row-side"><StatusTag status={s.status} detail={s.cancelledBy === 'HLV' ? 'Huấn luyện viên hủy' : s.cancelledBy ? `${s.cancelledBy} hủy` : null} /></td>
              <td className="row-extra">
                {s.rating != null ? <Rating value={s.rating} /> : s.reviewHint ? <Button size="sm" onClick={() => setReviewing(s)}>Đánh giá</Button> : s.status === 'Đã hoàn thành' ? <span className="supporting">Chưa đánh giá</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="supporting page__foot">Nội dung nhận xét đã gửi không hiển thị lại ở đây; chỉ điểm đánh giá được lưu trong lịch sử.</p>
      <ReviewDialog key={reviewing?.id ?? 'none'} session={reviewing} onClose={() => setReviewing(null)} />
    </>
  );
}

function CheckInsTab() {
  const checkIns = useCheckIns();
  if (checkIns.isLoading) return <LoadingBlock label="Đang tải lịch sử check-in" lines={5} />;
  if (checkIns.error) return <ErrorNotice error={checkIns.error} onRetry={checkIns.refetch} />;
  const { visits, limit } = checkIns.data;
  if (visits.length === 0) return <EmptyState title="Chưa có lượt check-in nào">Mỗi lần quét thẻ vào khu tập sẽ được ghi lại ở đây.</EmptyState>;

  return (
    <>
      <table className="datatable datatable--compact">
        <thead><tr><th scope="col">Ngày</th><th scope="col">Giờ vào</th><th scope="col">Giờ ra</th><th scope="col">Chi nhánh</th><th scope="col">Khu</th><th scope="col" className="only-narrow-cell"><span className="visually-hidden">Ghi chú</span></th></tr></thead>
        <tbody>
          {visits.map((v) => (
            <tr key={v.enteredAt}>
              <th scope="row" className="tabular row-lead">{formatDate(v.enteredAt)}</th>
              <td className="tabular row-side">
                <span className="only-narrow">Vào </span>{formatTime(v.enteredAt)}
                {v.leftAt && <span className="only-narrow">, ra {formatTime(v.leftAt)}</span>}
              </td>
              <td className="tabular hide-narrow">{v.leftAt ? formatTime(v.leftAt) : <span className="tag tag--info">Chưa ghi giờ ra</span>}</td>
              <td className="row-meta">{v.branchName}<span className="only-narrow">, khu {v.zone}</span></td>
              <td className="hide-narrow">{v.zone}</td>
              <td className="row-extra only-narrow-cell">{v.leftAt ? null : <span className="tag tag--info">Chưa ghi giờ ra</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="supporting page__foot">Hiển thị {limit} lượt gần nhất. Lượt chưa có giờ ra là lượt chưa quét thẻ khi rời khu tập.</p>
    </>
  );
}

const TABS = [{ key: 'buoi-pt', label: 'Buổi PT' }, { key: 'check-in', label: 'Check-in' }];

export default function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'buoi-pt';
  useEffect(() => { document.title = 'Lịch sử · FitLife Hub'; }, []);

  return (
    <div className="page">
      <header className="pagehead">
        <h1 className="page-title">Lịch sử</h1>
      </header>
      <div className="segmented" role="tablist" aria-label="Loại lịch sử">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" id={`tab-${t.key}`} aria-selected={tab === t.key} aria-controls="history-panel" className={`segmented__item ${tab === t.key ? 'is-active' : ''}`} onClick={() => setParams({ tab: t.key }, { replace: true })}>{t.label}</button>
        ))}
      </div>
      <div id="history-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'buoi-pt' ? <SessionsTab /> : <CheckInsTab />}
      </div>
    </div>
  );
}
