import { useEffect, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { Button } from '../../components/Button.jsx';
import { MembershipCard } from '../../components/MembershipCard.jsx';
import { TIERS } from '../../content/tiers.js';
import { formatMoney } from '../../lib/format.js';
import { useReveal } from '../../hooks/useReveal.js';
import { PATHS } from '../../routes/paths.js';
import { photos } from './photos.js';
import { PublicFooter, PublicNav } from './PublicChrome.jsx';

const DISCIPLINES = [
  { name: 'Gym', body: 'Tập sức mạnh và sức bền theo nhịp của riêng bạn.' },
  { name: 'Yoga', body: 'Dẻo dai hơn, thở sâu hơn, vững hơn sau mỗi buổi.' },
  { name: 'Spa', body: 'Phục hồi đúng cách để buổi tập sau tốt hơn buổi trước.' },
  { name: 'Huấn luyện 1-1', body: 'Một huấn luyện viên theo sát từng buổi và giữ bạn đúng lịch.' },
];

// Trình tự thật của một buổi tập với huấn luyện viên; các mốc thời gian là quy định hiện hành về đặt, đổi, hủy và đánh giá.
const PT_STEPS = [
  { title: 'Đặt buổi tập', body: 'Chọn ngày và khung giờ còn trống của huấn luyện viên trong 14 ngày tới, chậm nhất 2 giờ trước giờ tập.' },
  { title: 'Đổi lịch khi bận', body: 'Đổi hoặc hủy được khi còn ít nhất 12 giờ trước giờ tập. Buổi tập được trả lại vào gói của bạn.' },
  { title: 'Đến và tập', body: 'Quẹt thẻ vào cửa trước giờ hẹn. Đến muộn quá 15 phút, buổi tập có thể bị ghi vắng mặt.' },
  { title: 'Đánh giá', body: 'Chấm điểm buổi tập trong vòng 7 ngày để huấn luyện viên biết bạn cần gì.' },
];

const ACCOUNTS = [
  { role: 'Hội viên', body: 'Xem hạng thành viên, gói tập, lịch PT và hóa đơn của bạn.', param: 'hoi-vien' },
  { role: 'Huấn luyện viên', body: 'Xem lịch dạy, hủy lịch và ghi nhận kết quả từng buổi tập.', param: 'hlv' },
  { role: 'Quản lý', body: 'Theo dõi vận hành, doanh thu, tồn kho và nhân sự của chi nhánh.', param: 'quan-ly' },
];

/** Ba thẻ xếp dọc theo đường nghiêng 12°, đi lên từ Silver tới Platinum. Chỉ là hình minh họa, không có dữ liệu cá nhân. */
function CardSpread() {
  return (
    <div className="spread" aria-hidden="true">
      {TIERS.map((tier) => (
        <div key={tier.name} className={`spread__card spread__card--${tier.name.toLowerCase()}`}>
          <div className="spread__tilt"><MembershipCard member={{ tier: tier.name }} showcase /></div>
        </div>
      ))}
    </div>
  );
}

export default function LandingPage() {
  const root = useRef(null);
  useEffect(() => { document.title = 'FitLife Hub · Mỗi chuyển động, một bước tiến.'; }, []);

  // Một trình tự xuất hiện duy nhất khi mở trang, cùng một ngôn ngữ chuyển động: trượt lên theo dòng, rồi mờ dần vào.
  // Nội dung vẫn hiển thị đầy đủ và bấm được ngay nếu hiệu ứng không chạy.
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: 'power3.out' } })
        .from('.hero__line', { yPercent: 106, duration: 0.8, stagger: 0.1 })
        .fromTo('.hero__plane',
          { clipPath: 'inset(0% 0% 100% 0%)' },
          { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9 },
          0.1
        )
        .from('.hero__lede > *', { y: 14, opacity: 0, duration: 0.55, stagger: 0.07 }, 0.45)
        .from('.spread__card', { y: 46, opacity: 0, duration: 0.8, stagger: 0.1 }, 0.4)
        .from('.hero__photo', { opacity: 0, duration: 1 }, 0.2);
    }, root);
    return () => ctx.revert();
  }, []);
  useReveal(root);

  return (
    <div className="theme-public landing" ref={root}>
      <a className="skip-link" href="#noi-dung">Bỏ qua điều hướng</a>
      <PublicNav overlay />

      <main id="noi-dung">
        <section className={`hero ${photos.hero ? 'hero--photo' : ''}`}>
          {photos.hero && <div className="hero__photo"><img src={photos.hero} alt="" /></div>}
          <span className="hero__plane" aria-hidden="true" />
          <div className="shell hero__inner">
            <h1 className="display hero__title">
              <span className="hero__mask"><span className="hero__line">Mỗi chuyển <span className="hero__wrap">động,</span></span></span>
              <span className="hero__mask"><span className="hero__line">Một bước tiến.</span></span>
            </h1>
            <div className="hero__lower">
              <div className="hero__lede">
                <p>Gym, Yoga, Spa và huấn luyện cá nhân.<br />Tìm nhịp tập luyện phù hợp với bạn tại FitLife Hub.</p>
                <div className="hero__actions">
                  <Button to={PATHS.access} variant="primary">Đăng nhập ngay</Button>
                  <Link className="ulink hero__more" to={PATHS.tiers}>Khám phá hạng thành viên</Link>
                </div>
              </div>
              <CardSpread />
            </div>
          </div>
        </section>

        <section className="creed shell" aria-labelledby="tinh-than">
          <h2 id="tinh-than" className="creed__statement" data-reveal>
            Không ai mạnh lên sau một đêm. Sức mạnh đến từ những buổi tập bạn không bỏ.
          </h2>
          {photos.training && <img className="creed__photo" src={photos.training} alt="" data-reveal />}
          <ul className="creed__list">
            {DISCIPLINES.map((item, index) => (
              <li key={item.name} data-reveal style={{ '--i': index }}>
                <h3>{item.name}</h3>
                <p>{item.body}</p>
              </li>
            ))}
          </ul>
          <p className="creed__note" data-reveal>Một thẻ thành viên dùng được ở mọi chi nhánh, mở cửa đúng khu tập của gói bạn đang dùng.</p>
        </section>

        <section className="pt" id="huan-luyen" aria-labelledby="huan-luyen-title">
          <div className="shell">
            <h2 id="huan-luyen-title" className="page-title pt__title" data-reveal>Huấn luyện 1-1,<br />theo lịch của bạn</h2>
            <ol className="pt__steps">
              {PT_STEPS.map((step, index) => (
                <li key={step.title} className="pt__step" data-reveal style={{ '--i': index }}>
                  <span className="pt__number numeric" aria-hidden="true">{index + 1}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="tierband shell" aria-labelledby="hang-title">
          <div className="tierband__lead" data-reveal>
            <h2 id="hang-title" className="page-title">Quyền lợi lớn dần<br />theo từng hạng</h2>
            <p>Hạng thành viên được xét theo tổng chi tiêu của bạn trong 12 tháng gần nhất. Hạng càng cao, mỗi hóa đơn càng được giảm nhiều.</p>
            <Link className="ulink" to={PATHS.tiers}>Khám phá hạng thành viên</Link>
          </div>
          <ol className="tierband__list">
            {TIERS.map((tier, index) => (
              <li key={tier.name} className={`tierband__row tierband__row--${tier.name.toLowerCase()}`} data-reveal style={{ '--i': index }}>
                <span className="tierband__name">{tier.name}</span>
                <span className="tierband__when">{tier.threshold === 0 ? 'Hạng khởi đầu của hội viên mới' : `Chi tiêu từ ${formatMoney(tier.threshold)}`}</span>
                <span className="tierband__perk">{tier.discountPercent === 0 ? 'Tích điểm Loyalty' : `Giảm ${tier.discountPercent}% mỗi hóa đơn`}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="entries" id="dang-nhap" aria-labelledby="dang-nhap-title">
          <div className="shell">
            <h2 id="dang-nhap-title" className="page-title" data-reveal>Đăng nhập</h2>
            <p className="entries__lead" data-reveal>Chọn loại tài khoản của bạn.</p>
            <ul className="entries__list">
              {ACCOUNTS.map((entry, index) => (
                <li key={entry.role} data-reveal style={{ '--i': index }}>
                  <Link className="entry" to={`${PATHS.access}?vai-tro=${entry.param}`}>
                    <span className="entry__role">{entry.role}</span>
                    <span className="entry__body">{entry.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
