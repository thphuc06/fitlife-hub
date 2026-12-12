import { useEffect, useState } from 'react';
import { useClock } from '../../../hooks/useClock.js';
import { useReport } from '../../../hooks/managementQueries.js';
import { useSession } from '../../../hooks/useSession.js';
import { formatDate, formatNumber } from '../../../lib/format.js';
import { DataTable, Metric, MetricStrip, MonthSelect, Panel, ReportPage, YearSelect, metricState } from './shared.jsx';

export default function StaffPage() {
  const clock = useClock();
  const { session } = useSession();
  const [choice, setChoice] = useState(null);
  useEffect(() => { document.title = 'Nhân sự · FitLife Hub'; }, []);
  const period = choice ?? (clock.year ? { year: clock.year, month: clock.month } : null);
  const transfers = useReport('staff/transfers', period ?? {}, Boolean(period));
  const rows = transfers.data?.rows ?? [];
  const branchId = session.user.branchId;
  const mine = rows.filter((r) => r.fromBranchId === branchId || r.toBranchId === branchId);

  return (
    <ReportPage
      title="Nhân sự"
      summary="Nhân viên nào được điều chuyển giữa các chi nhánh trong tháng, từ đâu đến đâu và có hiệu lực ngày nào."
      filters={period && (
        <>
          <YearSelect value={period.year} currentYear={clock.year ?? period.year} onChange={(year) => setChoice({ ...period, year })} />
          <MonthSelect value={period.month} onChange={(month) => setChoice({ ...period, month })} />
        </>
      )}
    >
      <MetricStrip>
        <Metric lead label="Lượt điều chuyển trong tháng" value={formatNumber(rows.length)} note="Toàn hệ thống" state={metricState(transfers)} />
        <Metric label="Liên quan chi nhánh đang chọn" value={formatNumber(mine.length)} note="Chuyển đi hoặc chuyển đến" state={metricState(transfers)} />
      </MetricStrip>

      <Panel
        id="transfers" title="Lịch sử điều chuyển" query={transfers} period={(d) => `Tháng ${d.month}/${d.year}`}
        isEmpty={(d) => d.rows.length === 0} emptyTitle="Không có điều chuyển nào có hiệu lực trong tháng này"
        emptyBody="Báo cáo chỉ liệt kê điều chuyển giữa hai chi nhánh; nghỉ việc và thay đổi lương không nằm trong báo cáo. Chọn một tháng khác để xem."
        note="Trang này chỉ để tra cứu và đối chiếu. Việc duyệt và thực hiện điều chuyển không làm ở đây."
      >
        {(d) => (
          <DataTable
            caption="Lịch sử điều chuyển nhân sự" pageSize={15} unit="lượt" rowKey={(r) => `${r.employeeId}-${r.effectiveDate}`} rows={d.rows} defaultSort={{ key: 'effectiveDate', dir: 'asc' }}
            searchKeys={['name', 'employeeId', 'fromBranchName', 'toBranchName']} searchLabel="Tìm theo tên, mã nhân viên hoặc chi nhánh"
            columns={[
              { key: 'effectiveDate', label: 'Ngày hiệu lực', sortable: true, render: (r) => <span className="tabular">{formatDate(r.effectiveDate)}</span> },
              { key: 'name', label: 'Nhân viên', sortable: true, render: (r) => <>{r.name} <span className="supporting">{r.employeeId}</span></> },
              { key: 'fromBranchName', label: 'Từ chi nhánh', sortable: true, render: (r) => <>{r.fromBranchName ?? r.fromBranchId} <span className="supporting">{r.fromBranchId}</span></> },
              { key: 'toBranchName', label: 'Đến chi nhánh', sortable: true, render: (r) => <>{r.toBranchName ?? r.toBranchId} <span className="supporting">{r.toBranchId}</span></> },
            ]}
          />
        )}
      </Panel>
    </ReportPage>
  );
}
