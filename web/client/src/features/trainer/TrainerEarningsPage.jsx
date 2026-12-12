import { useEffect, useState } from 'react';
import { EmptyState, ErrorNotice, LoadingBlock } from '../../components/States.jsx';
import { BarList } from '../../components/charts/BarList.jsx';
import { useClock } from '../../hooks/useClock.js';
import { useTrainerEarnings } from '../../hooks/trainerQueries.js';
import { formatDecimal, formatNumber, formatCompactMoney } from '../../lib/format.js';
import { Metric, MetricStrip, MonthSelect, ReportPage, YearSelect } from '../management/reports/shared.jsx';

const money = (n) => `${formatDecimal(n, 2)} đ`;

export default function TrainerEarningsPage() {
  const clock = useClock();
  const [choice, setChoice] = useState(null);
  useEffect(() => { document.title = 'Thu nhập PT · FitLife Hub'; }, []);
  const period = choice ?? (clock.year && clock.month ? { year: clock.year, month: clock.month } : null);
  const query = useTrainerEarnings(period);
  const data = query.data;
  return (
    <ReportPage title="Thu nhập từ PT" summary="Theo dõi thu nhập và số buổi tập đã hoàn thành theo từng tháng."
      filters={period && <>
        <MonthSelect value={period.month} onChange={(month) => setChoice({ ...period, month })} />
        <YearSelect value={period.year} currentYear={clock.year ?? period.year} onChange={(year) => setChoice({ ...period, year })} />
      </>}>
      {!period && (clock.error ? <ErrorNotice error={clock.error} onRetry={clock.refetch} /> : <LoadingBlock />)}
      {period && query.isPending && <LoadingBlock label="Đang tải thu nhập PT" />}
      {period && query.error && <ErrorNotice error={query.error} onRetry={query.refetch} />}
      {period && data && !query.error && <>
        <MetricStrip label={`Thu nhập PT tháng ${data.month}/${data.year}`}>
          <Metric lead label="Thu nhập trong tháng" value={money(data.totals.commission)} note={`Tháng ${data.month}/${data.year}`} />
          <Metric label="Buổi tập đã hoàn thành" value={formatNumber(data.totals.completedSessions)} note="Trong kỳ đã chọn" />
        </MetricStrip>
        <section className="panel trainer-earnings" aria-labelledby="earnings-detail">
          <header className="panel__head"><div className="panel__titles"><h2 id="earnings-detail" className="panel__title">Chi tiết theo chi nhánh</h2><p className="supporting">Tháng {data.month}/{data.year}</p></div></header>
          <div className="panel__body">
            {data.rows.length === 0 ? <EmptyState title="Chưa có buổi PT hoàn thành trong tháng này">Chọn tháng khác để xem thu nhập.</EmptyState> : <>
              {data.rows.length > 1 && <BarList ariaLabel="Thu nhập PT theo chi nhánh" valueFormat={formatCompactMoney} rows={data.rows.map(r => ({ key: r.branchId, label: r.branchName ?? r.branchId, value: r.commission }))} />}
              <table className="trainer-earnings__table">
                <thead><tr><th scope="col">Chi nhánh</th><th scope="col">Số buổi</th><th scope="col">Thu nhập PT</th></tr></thead>
                <tbody>{data.rows.map(r => <tr key={r.branchId}><th scope="row">{r.branchName ?? r.branchId}</th><td>{formatNumber(r.completedSessions)}</td><td>{money(r.commission)}</td></tr>)}</tbody>
                <tfoot><tr><th scope="row">Tổng cộng</th><td>{formatNumber(data.totals.completedSessions)}</td><td>{money(data.totals.commission)}</td></tr></tfoot>
              </table>
            </>}
          </div>
          <p className="panel__note">Khoản thu nhập này được tính theo tỷ lệ hoa hồng của các buổi PT đã hoàn thành, chưa bao gồm lương cơ bản. Buổi vắng mặt hoặc đã hủy không được tính.</p>
        </section>
      </>}
    </ReportPage>
  );
}
