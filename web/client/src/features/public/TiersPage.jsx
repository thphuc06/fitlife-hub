import { useEffect, useRef } from 'react';
import { Button } from '../../components/Button.jsx';
import { MembershipCard } from '../../components/MembershipCard.jsx';
import { POINT_RULES, TIERS, TIER_RULES } from '../../content/tiers.js';
import { formatMoney } from '../../lib/format.js';
import { useReveal } from '../../hooks/useReveal.js';
import { PATHS } from '../../routes/paths.js';
import { PublicFooter, PublicNav } from './PublicChrome.jsx';

const thresholdText = (tier) => (tier.threshold === 0 ? 'Không yêu cầu' : `Từ ${formatMoney(tier.threshold)}`);
const discountText = (tier) => (tier.discountPercent === 0 ? 'Chưa áp dụng' : `${tier.discountPercent}%`);

/**
 * Trang giới thiệu hạng thành viên: điều kiện, ngưỡng chi tiêu và quyền lợi của ba hạng.
 * Thẻ ở đây là hình minh họa của từng hạng, không gắn với hội viên nào.
 */
export default function TiersPage() {
  const root = useRef(null);
  useEffect(() => { document.title = 'Hạng thành viên · FitLife Hub'; }, []);
  useReveal(root);

  return (
    <div className="theme-public tiers" ref={root}>
      <a className="skip-link" href="#noi-dung">Bỏ qua điều hướng</a>
      <PublicNav />
      <main id="noi-dung">
        <header className="shell tiers__head">
          <h1 className="display tiers__title">Hạng thành viên</h1>
          <p className="tiers__lead">Ba hạng Silver, Gold và Platinum được xét theo tổng chi tiêu của bạn trong 12 tháng gần nhất. Hạng càng cao, mỗi hóa đơn càng được giảm nhiều.</p>
        </header>

        <section className="shell" aria-label="Ba hạng thành viên">
          <ol className="tiers__grid">
            {TIERS.map((tier, index) => (
              <li key={tier.name} className={`tier tier--${tier.name.toLowerCase()}`} data-reveal style={{ '--i': index }}>
                <div className="tier__card"><MembershipCard member={{ tier: tier.name }} showcase /></div>
                <h2 className="tier__name">{tier.name}</h2>
                <dl className="tier__facts">
                  <div>
                    <dt>Chi tiêu 12 tháng</dt>
                    <dd className="numeric">{thresholdText(tier)}</dd>
                  </div>
                  <div>
                    <dt>Giảm giá hóa đơn</dt>
                    <dd className="numeric">{discountText(tier)}</dd>
                  </div>
                </dl>
                <p className="tier__condition">{tier.condition}</p>
                <h3 className="tier__sub">Quyền lợi</h3>
                <ul className="tier__benefits">
                  {tier.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        <section className="shell tiers__compare" aria-labelledby="so-sanh" data-reveal>
          <h2 id="so-sanh" className="page-title">So sánh ba hạng</h2>
          <div className="tiers__tablewrap" tabIndex={0} role="group" aria-label="Bảng so sánh ba hạng, cuộn ngang nếu cần">
            <table className="tiers__table">
              <thead>
                <tr><th scope="col"><span className="visually-hidden">Tiêu chí</span></th>{TIERS.map((tier) => <th key={tier.name} scope="col">{tier.name}</th>)}</tr>
              </thead>
              <tbody>
                <tr><th scope="row">Tổng chi tiêu 12 tháng gần nhất</th>{TIERS.map((tier) => <td key={tier.name}>{thresholdText(tier)}</td>)}</tr>
                <tr><th scope="row">Giảm giá trên mỗi hóa đơn</th>{TIERS.map((tier) => <td key={tier.name}>{discountText(tier)}</td>)}</tr>
                <tr><th scope="row">Tích điểm Loyalty</th>{TIERS.map((tier) => <td key={tier.name}>1 điểm mỗi 100.000 đ</td>)}</tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="tiers__rules" aria-labelledby="cach-xet">
          <div className="shell tiers__rulesgrid">
            <div>
              <h2 id="cach-xet" className="page-title" data-reveal>Cách xét hạng</h2>
              <ul className="tiers__rulelist">
                {TIER_RULES.map((rule, index) => (
                  <li key={rule.title} data-reveal style={{ '--i': index }}>
                    <h3>{rule.title}</h3>
                    <p>{rule.body}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div data-reveal>
              <h2 className="page-title">Điểm Loyalty</h2>
              <ul className="tiers__points">
                {POINT_RULES.map((rule) => <li key={rule}>{rule}</li>)}
              </ul>
            </div>
          </div>
        </section>

        <section className="shell tiers__cta" data-reveal>
          <p>Hạng, điểm và mức chi tiêu còn thiếu để lên hạng kế tiếp luôn có trong tài khoản của bạn.</p>
          <Button to={`${PATHS.access}?vai-tro=hoi-vien`} variant="primary">Đăng nhập để xem hạng của bạn</Button>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
