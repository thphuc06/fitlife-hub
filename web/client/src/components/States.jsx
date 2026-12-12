import { Button } from './Button.jsx';

/** Đang tải: khối xương, có nhãn cho trình đọc màn hình. Không hiển thị số 0 thay cho dữ liệu chưa có. */
export function LoadingBlock({ label = 'Đang tải dữ liệu', lines = 3 }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: lines }, (_, i) => <span key={i} className="loading__bar" style={{ width: `${88 - i * 17}%` }} aria-hidden="true" />)}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty">
      <p className="empty__title">{title}</p>
      {children && <p className="empty__body">{children}</p>}
      {action && <div className="empty__action">{action}</div>}
    </div>
  );
}

const TONE_BY_STATUS = { rejected: 'warning', business_error: 'warning', validation_error: 'warning', not_found: 'info', not_implemented: 'info' };
const TITLE_BY_STATUS = {
  rejected: 'Yêu cầu không được chấp nhận',
  business_error: 'Thao tác vi phạm quy tắc nghiệp vụ',
  validation_error: 'Dữ liệu chưa hợp lệ',
  not_found: 'Không tìm thấy',
  not_implemented: 'Thao tác này chưa được hỗ trợ',
  network_error: 'Mất kết nối',
  system_error: 'Không lấy được dữ liệu',
  forbidden: 'Không có quyền thực hiện',
  unauthorized: 'Phiên đăng nhập đã hết hạn',
};

/**
 * Thông báo lỗi tại chỗ. Phân biệt: bị từ chối (RETURN 1), lỗi nghiệp vụ (THROW), lỗi hệ thống, mất kết nối.
 * Với RETURN 1, hiển thị danh sách điều kiện cần kiểm tra thay vì một nguyên nhân khẳng định.
 */
export function ErrorNotice({ error, onRetry, compact = false }) {
  if (!error) return null;
  const tone = TONE_BY_STATUS[error.status] ?? 'danger';
  const conditions = error.details?.conditions;
  return (
    <div className={`notice notice--${tone} ${compact ? 'notice--compact' : ''}`} role="alert">
      <p className="notice__title">{TITLE_BY_STATUS[error.status] ?? 'Có lỗi xảy ra'}</p>
      <p className="notice__body">{error.message}</p>
      {conditions?.length > 0 && (
        <>
          <p className="notice__body">Các điều kiện cần kiểm tra lại:</p>
          <ul className="notice__list">{conditions.map((c) => <li key={c}>{c}</li>)}</ul>
        </>
      )}
      {error.details?.nextStep && <p className="notice__body">{error.details.nextStep}</p>}
      {error.details?.code && error.status !== 'rejected' && <p className="notice__code">Mã lỗi: {String(error.details.code)}</p>}
      {onRetry && <div className="notice__action"><Button size="sm" onClick={onRetry}>Thử lại</Button></div>}
    </div>
  );
}

export function Notice({ tone = 'info', title, children }) {
  return (
    <div className={`notice notice--${tone}`}>
      {title && <p className="notice__title">{title}</p>}
      <div className="notice__body">{children}</div>
    </div>
  );
}

const STATUS_TONE = { 'Đã đặt': 'info', 'Đã hoàn thành': 'success', 'Vắng mặt': 'warning', 'Đã hủy': 'neutral' };

/** Nhãn trạng thái lịch hẹn. Chỉ hiển thị đúng chuỗi trạng thái do CSDL trả về. */
export function StatusTag({ status, detail }) {
  return (
    <span className={`tag tag--${STATUS_TONE[status] ?? 'neutral'}`}>
      {status}{detail ? ` (${detail})` : ''}
    </span>
  );
}
