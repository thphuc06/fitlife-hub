import { useRef } from 'react';
import { Mark } from './Wordmark.jsx';
import { tierStyle } from '../lib/tier.js';
import { formatNumber } from '../lib/format.js';

/**
 * Thẻ thành viên — thành phần nhận diện của Member Portal.
 * Chất liệu được chọn theo member.tier (TenHang từ usp_XemHangVaGoi); không có hạng nào được ghi cứng.
 * Chỉ hiển thị dữ liệu thật có trong result set: họ tên, mã hội viên, hạng, điểm Loyalty.
 * Không có số thẻ, mã QR, ngày hết hạn hay quyền lợi vì dữ liệu không có.
 * showcase: thẻ minh họa cho trang chủ và trang Hạng thành viên — chỉ có thương hiệu và tên hạng, không có dữ liệu cá nhân.
 */
export function MembershipCard({ member, showcase = false }) {
  const ref = useRef(null);
  const style = tierStyle(member.tier);

  // Vệt sáng dịch theo con trỏ trên thiết bị có chuột. Không có chuyển động tự chạy.
  const onPointerMove = (event) => {
    if (event.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--sheen-x', ((event.clientX - rect.left) / rect.width).toFixed(3));
  };
  const onPointerLeave = () => ref.current?.style.removeProperty('--sheen-x');

  return (
    <article
      ref={ref}
      className={`mcard mcard--${style.key}`}
      data-tier={member.tier}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      aria-label={showcase ? `Thẻ thành viên hạng ${member.tier}` : `Thẻ thành viên hạng ${member.tier} của ${member.name}`}
    >
      <span className="mcard__metal" aria-hidden="true" />
      <span className="mcard__grain" aria-hidden="true" />
      <span className="mcard__sheen" aria-hidden="true" />
      <Mark className="mcard__emboss" size={120} />

      <div className="mcard__content">
        <header className="mcard__top">
          <span className="mcard__brand">
            <Mark size={16} />
            <span>FITLIFE HUB</span>
          </span>
          <span className="mcard__tier">
            <span className="mcard__caption">Hạng thành viên</span>
            <strong>{member.tier}</strong>
          </span>
        </header>

        {showcase ? (
          <footer className="mcard__bottom">
            <span className="mcard__holder"><span className="mcard__caption">Thẻ thành viên</span></span>
          </footer>
        ) : (
          <footer className="mcard__bottom">
            <span className="mcard__holder">
              <strong>{member.name}</strong>
              <span className="mcard__caption">Mã hội viên {member.id}</span>
            </span>
            <span className="mcard__points">
              <strong className="numeric">{formatNumber(member.loyaltyPoints)}</strong>
              <span className="mcard__caption">điểm Loyalty</span>
            </span>
          </footer>
        )}
      </div>
    </article>
  );
}
