import { useEffect } from 'react';
import { EmptyState, ErrorNotice, LoadingBlock } from '../../components/States.jsx';
import { useProfile } from '../../hooks/memberQueries.js';
import { PackageRow } from './PackageRow.jsx';

export default function PackagesPage() {
  const profile = useProfile();
  useEffect(() => { document.title = 'Gói tập · FitLife Hub'; }, []);

  return (
    <div className="page">
      <header className="pagehead">
        <h1 className="page-title">Gói tập</h1>
        <p className="pagehead__lead">Các gói chưa hết hạn của bạn. Gói đã hết hạn không nằm trong danh sách này.</p>
      </header>

      {profile.isLoading && <LoadingBlock label="Đang tải gói tập" lines={4} />}
      {profile.error && <ErrorNotice error={profile.error} onRetry={profile.refetch} />}

      {profile.data && (() => {
        const active = profile.data.packages.filter((p) => p.status === 'active');
        const upcoming = profile.data.packages.filter((p) => p.status === 'upcoming');
        if (active.length + upcoming.length === 0) {
          return <EmptyState title="Bạn không có gói nào còn hạn">Gói tập được mua và gia hạn tại quầy của chi nhánh.</EmptyState>;
        }
        return (
          <>
            {active.length > 0 && (
              <section aria-labelledby="active-title">
                <h2 id="active-title" className="section-title">Đang hiệu lực</h2>
                <ul className="pkglist">{active.map((pkg) => <PackageRow key={pkg.key} pkg={pkg} />)}</ul>
              </section>
            )}
            {upcoming.length > 0 && (
              <section aria-labelledby="upcoming-title">
                <h2 id="upcoming-title" className="section-title">Chưa bắt đầu</h2>
                <ul className="pkglist">{upcoming.map((pkg) => <PackageRow key={pkg.key} pkg={pkg} />)}</ul>
              </section>
            )}
            {profile.data.packages.some((p) => p.isPT) && (
              <p className="supporting page__foot">Số buổi còn có thể đặt của gói PT đã trừ các lịch đang đặt và các buổi vắng mặt; đây không phải số buổi chưa tập.</p>
            )}
          </>
        );
      })()}
    </div>
  );
}
