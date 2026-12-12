import { useEffect, useState } from 'react';
import { BarList } from '../../../components/charts/BarList.jsx';
import { EmptyState } from '../../../components/States.jsx';
import { useClock } from '../../../hooks/useClock.js';
import { useReport } from '../../../hooks/managementQueries.js';
import { formatCompactMoney, formatDecimal, formatMoney, formatNumber } from '../../../lib/format.js';
import { DataTable, Metric, MetricStrip, MonthSelect, Panel, ReportPage, Segmented, YearSelect, metricState } from './shared.jsx';

const CHART_MIN_ROWS = 2;
const CHART_MAX_ROWS = 12;
const sum = (rows, key) => rows.reduce((total, row) => total + (row[key] ?? 0), 0);

export default function PtServicePage() {
  const clock = useClock();
  const [choice, setChoice] = useState(null);
  const [view, setView] = useState('branch');
  useEffect(() => { document.title = 'Dịch vụ PT · FitLife Hub'; }, []);
  const period = choice ?? (clock.year ? { year: clock.year, month: clock.month } : null);
  const commission = useReport('pt/commission', period ?? {}, Boolean(period));
  const performance = useReport('pt/trainer-performance', period ?? {}, Boolean(period));

  // Báo cáo trả số liệu của mọi chi nhánh; lựa chọn "Chi nhánh đang chọn" chỉ thu hẹp phần hiển thị trên các dòng đã tải.
  const visible = (data) => (!data ? [] : view === 'branch' ? data.rows.filter((r) => r.branchId === data.currentBranchId) : data.rows);
  const commissionRows = visible(commission.data);
  const performanceRows = visible(performance.data);
  const viewLabel = view === 'branch' ? 'chi nhánh đang chọn' : 'toàn hệ thống';
  const periodText = (d) => `Tháng ${d.month}/${d.year}, hiển thị ${viewLabel}`;
  const noneForBranch = (data) => <EmptyState title="Chi nhánh đang chọn không có dòng nào trong tháng này">Chuyển sang "Toàn hệ thống" để xem {formatNumber(data.rows.length)} dòng của các chi nhánh khác.</EmptyState>;

  return (
    <ReportPage
      title="Dịch vụ PT"
      summary="Theo dõi số buổi PT hoàn thành, thu nhập từ PT và hiệu suất của đội ngũ huấn luyện viên."
      filters={period && (
        <>
          <YearSelect value={period.year} currentYear={clock.year ?? period.year} onChange={(year) => setChoice({ ...period, year })} />
          <MonthSelect value={period.month} onChange={(month) => setChoice({ ...period, month })} />
          <Segmented label="Phạm vi hiển thị" value={view} onChange={setView} options={[{ value: 'branch', label: 'Chi nhánh đang chọn' }, { value: 'system', label: 'Toàn hệ thống' }]} />
        </>
      )}
    >
      <MetricStrip label={`Chỉ số chính của ${viewLabel}`}>
        <Metric lead label="Buổi PT hoàn thành" value={formatNumber(sum(commissionRows, 'completedSessions'))} note={`Của ${viewLabel}`} state={metricState(commission, commissionRows.length > 0)} />
        <Metric label="Tổng thu nhập PT" value={formatMoney(sum(commissionRows, 'commission'))} note="Theo phạm vi đang xem, chưa gồm lương cơ bản" state={metricState(commission, commissionRows.length > 0)} />
        <Metric label="Huấn luyện viên có buổi dạy" value={formatNumber(new Set(commissionRows.map((r) => r.trainerId)).size)} state={metricState(commission, commissionRows.length > 0)} />
        <Metric label="Lượt hủy muộn của HLV" tone={sum(performanceRows, 'lateCancelled') > 0 ? 'warning' : undefined} value={formatNumber(sum(performanceRows, 'lateCancelled'))} note="Hủy khi còn dưới 12 giờ" state={metricState(performance, performanceRows.length > 0)} />
      </MetricStrip>

      <Panel
        id="commission" title="Thu nhập theo huấn luyện viên" query={commission} period={periodText}
        isEmpty={(d) => d.rows.length === 0} emptyTitle="Không có buổi PT hoàn thành nào trong tháng đã chọn" emptyBody="Chọn một tháng khác."
        note="Mỗi dòng là một huấn luyện viên tại một chi nhánh, nên người được điều chuyển giữa tháng có hai dòng. Khoản thu nhập PT được tính trên các buổi đã hoàn thành, chưa bao gồm lương cơ bản."
      >
        {(d) => (commissionRows.length === 0 ? noneForBranch(d) : (
          <>
            {commissionRows.length >= CHART_MIN_ROWS && commissionRows.length <= CHART_MAX_ROWS && (
              <div className="pt-comparison"><h3 className="report-subtitle">So sánh thu nhập PT</h3><BarList ariaLabel="Thu nhập PT theo huấn luyện viên" valueFormat={formatCompactMoney} rows={[...commissionRows].sort((a, b) => b.commission - a.commission).map((r) => ({ key: `${r.trainerId}-${r.branchId}`, label: r.trainerName, sub: `${r.trainerId}, ${r.branchName ?? r.branchId}`, value: r.commission }))} /></div>
            )}
            <h3 className="report-subtitle">Chi tiết thu nhập theo chi nhánh</h3>
            <DataTable
              key={view} caption="Thu nhập PT theo chi nhánh" pageSize={15} rowKey={(r) => `${r.trainerId}-${r.branchId}`} rows={commissionRows} defaultSort={{ key: 'commission', dir: 'desc' }}
              searchKeys={commissionRows.length > 15 ? ['trainerName', 'trainerId', 'branchName'] : undefined} searchLabel="Tìm theo tên, mã hoặc chi nhánh"
              columns={[
                { key: 'trainerId', label: 'Mã', hideNarrow: true, render: (r) => <span className="tabular">{r.trainerId}</span> },
                { key: 'trainerName', label: 'Huấn luyện viên', sortable: true, render: (r) => <>{r.trainerName} <span className="supporting only-narrow">{r.trainerId}</span></> },
                { key: 'branchName', label: 'Chi nhánh', sortable: true, render: (r) => r.branchName ?? r.branchId },
                { key: 'completedSessions', label: 'Buổi hoàn thành', num: true, sortable: true, render: (r) => formatNumber(r.completedSessions) },
                { key: 'commission', label: 'Thu nhập PT', num: true, strong: true, sortable: true, render: (r) => formatMoney(r.commission) },
              ]}
            />
          </>
        ))}
      </Panel>

      <Panel
        id="performance" title="Hiệu suất huấn luyện viên" query={performance} period={periodText}
        isEmpty={(d) => d.rows.length === 0} emptyTitle="Chưa có số liệu hiệu suất cho tháng đã chọn" emptyBody="Chọn một tháng khác."
        note="Buổi dạy là số buổi đã hoàn thành. Hủy muộn là số lần huấn luyện viên hủy khi còn dưới 12 giờ trước giờ tập. Điểm đánh giá là trung bình các buổi đã được hội viên chấm; ô trống nghĩa là chưa có buổi nào được chấm."
      >
        {(d) => (performanceRows.length === 0 ? noneForBranch(d) : (
          <DataTable
            key={view} caption="Hiệu suất huấn luyện viên" pageSize={15} rowKey={(r) => `${r.trainerId}-${r.branchId}`} rows={performanceRows} defaultSort={{ key: 'completed', dir: 'desc' }}
            searchKeys={performanceRows.length > 15 ? ['trainerName', 'trainerId', 'branchName'] : undefined} searchLabel="Tìm theo tên, mã hoặc chi nhánh"
            columns={[
              { key: 'trainerName', label: 'Huấn luyện viên', sortable: true, render: (r) => <>{r.trainerName} <span className="supporting">{r.trainerId}</span></> },
              { key: 'branchName', label: 'Chi nhánh', sortable: true, hideNarrow: true, render: (r) => r.branchName ?? r.branchId },
              { key: 'completed', label: 'Buổi hoàn thành', num: true, strong: true, sortable: true, render: (r) => formatNumber(r.completed) },
              { key: 'absent', label: 'Hội viên vắng', num: true, sortable: true, render: (r) => formatNumber(r.absent) },
              { key: 'trainerCancelled', label: 'HLV hủy', num: true, sortable: true, render: (r) => formatNumber(r.trainerCancelled) },
              { key: 'lateCancelled', label: 'Hủy muộn', num: true, sortable: true, render: (r) => (r.lateCancelled > 0 ? <span className="tag tag--warning">{formatNumber(r.lateCancelled)}</span> : '0') },
              { key: 'avgRating', label: 'Điểm đánh giá TB', num: true, sortable: true, render: (r) => (r.avgRating == null ? '' : <span className="report-rating">{formatDecimal(r.avgRating)}</span>) },
            ]}
          />
        ))}
      </Panel>
    </ReportPage>
  );
}
