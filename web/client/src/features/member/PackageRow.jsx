import { Button } from '../../components/Button.jsx';
import { formatDate } from '../../lib/format.js';
import { PATHS } from '../../routes/paths.js';

/** Một gói đã mua còn hạn. Số buổi chỉ hiển thị với gói PT; gói khác trả null nên không hiện số 0. */
export function PackageRow({ pkg, showAction = true }) {
  const upcoming = pkg.status === 'upcoming';
  return (
    <li className="pkg">
      <div className="pkg__main">
        <p className="pkg__name">{pkg.name}</p>
        <p className="supporting">
          {upcoming ? `Bắt đầu ${formatDate(pkg.startDate)}, hết hạn ${formatDate(pkg.endDate)}` : `Hết hạn ${formatDate(pkg.endDate)}`}
          {!upcoming && pkg.daysLeft >= 0 && ` (còn ${pkg.daysLeft} ngày)`}
        </p>
      </div>
      <div className="pkg__meta">
        <span className="tag tag--neutral">{pkg.type}</span>
        {upcoming && <span className="tag tag--info">Chưa bắt đầu</span>}
      </div>
      {pkg.isPT && pkg.bookableSessions != null && (
        <div className="pkg__pt">
          <p><span className="numeric pkg__count">{pkg.bookableSessions}</span> buổi còn có thể đặt</p>
          {showAction && pkg.bookableSessions > 0 && <Button size="sm" to={`${PATHS.member.booking}?goi=${pkg.key}`}>Đặt lịch với gói này</Button>}
        </div>
      )}
    </li>
  );
}
