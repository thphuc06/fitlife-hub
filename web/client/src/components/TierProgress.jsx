import { tierProgress } from '../lib/tier.js';
import { formatMoney } from '../lib/format.js';

/**
 * Chi tiêu 12 tháng và tiến trình tới hạng kế tiếp.
 * Thanh = chi tiêu 12 tháng / ngưỡng hạng kế tiếp, tính từ 0 đ (xem lib/tier.js); chú thích ghi rõ cách tính.
 */
export function TierProgress({ member }) {
  const progress = tierProgress(member);

  return (
    <section className="tierprog" aria-label="Chi tiêu và tiến trình lên hạng">
      <dl className="tierprog__figures">
        <div>
          <dt className="label">Chi tiêu 12 tháng</dt>
          <dd className="numeric tierprog__value">{formatMoney(member.spend12m)}</dd>
        </div>
        {progress ? (
          <div>
            <dt className="label">Cần chi tiêu thêm để lên {member.nextTier}</dt>
            <dd className="numeric tierprog__value">{formatMoney(member.amountToNextTier)}</dd>
          </div>
        ) : (
          <div>
            <dt className="label">Hạng kế tiếp</dt>
            <dd className="tierprog__top">Bạn đang ở hạng cao nhất</dd>
          </div>
        )}
      </dl>

      {progress && (
        <>
          <div
            className="tierprog__bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={member.nextTierThreshold}
            aria-valuenow={member.spend12m}
            aria-valuetext={`${formatMoney(member.spend12m)} trên ngưỡng ${formatMoney(member.nextTierThreshold)} của hạng ${member.nextTier}`}
          >
            <span className="tierprog__fill" style={{ width: `${Math.max(progress.ratio * 100, 2)}%` }} />
          </div>
          <p className="supporting tierprog__note">
            <span>0 đ</span>
            <span>Ngưỡng hạng {member.nextTier}: {formatMoney(member.nextTierThreshold)}</span>
          </p>
          <p className="supporting">Thanh so sánh chi tiêu 12 tháng với ngưỡng của hạng {member.nextTier}, tính từ 0 đ.</p>
        </>
      )}
    </section>
  );
}
