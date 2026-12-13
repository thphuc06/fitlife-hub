import { useEffect, useState } from 'react';
import { BarList } from '../../../components/charts/BarList.jsx';
import { ColumnChart } from '../../../components/charts/ColumnChart.jsx';
import { Notice } from '../../../components/States.jsx';
import { useClock } from '../../../hooks/useClock.js';
import { useReport } from '../../../hooks/managementQueries.js';
import { formatCompactMoney, formatMoney, formatNumber, formatPercentValue } from '../../../lib/format.js';
import { DataTable, Metric, MetricStrip, MonthSelect, Panel, ReportPage, YearSelect, metricState } from './shared.jsx';

export const REVENUE_SERIES = [{ key: 'packages', name: 'Gói dịch vụ', color: 'var(--chart-a)' }, { key: 'products', name: 'Sản phẩm', color: 'var(--chart-b)' }];
export const monthlyChartData = (d) => d.months.map((m) => ({ key: m.month, label: `T${m.month}`, tooltipLabel: `Tháng ${m.month}/${d.year}`, values: { packages: m.packageRevenue, products: m.productRevenue } }));

const PERIOD_COLUMNS = [
  { key: 'label', label: 'Kỳ', nowrap: true },
  { key: 'invoices', label: 'Số hóa đơn', num: true, render: (r) => formatNumber(r.invoices) },
  { key: 'packageRevenue', label: 'Gói dịch vụ', num: true, render: (r) => formatMoney(r.packageRevenue) },
  { key: 'productRevenue', label: 'Sản phẩm', num: true, render: (r) => formatMoney(r.productRevenue) },
  { key: 'revenue', label: 'Doanh thu', num: true, strong: true, render: (r) => formatMoney(r.revenue) },
];
const share = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)}% doanh thu năm` : null);

export default function RevenuePage() {
  const clock = useClock();
  const [yearChoice, setYear] = useState(null);
  const [range, setRange] = useState({ from: 1, to: 12 });
  useEffect(() => { document.title = 'Doanh thu · FitLife Hub'; }, []);
  const year = yearChoice ?? clock.year;
  const rangeValid = range.from <= range.to;
  const branch = useReport('revenue/branch', { year }, Boolean(year));
  const comparison = useReport('revenue/comparison', { year, fromMonth: range.from, toMonth: range.to }, Boolean(year) && rangeValid);

  const total = branch.data?.total ?? null;
  const best = branch.data?.months.reduce((top, m) => (top == null || m.revenue > top.revenue ? m : top), null) ?? null;
  const state = metricState(branch, Boolean(total));
  const mine = comparison.data?.branches.find((b) => b.branchId === comparison.data.currentBranchId) ?? null;

  return (
    <ReportPage
      title="Doanh thu"
      summary="Chi nhánh thu được bao nhiêu, từ gói dịch vụ hay sản phẩm, và đứng ở đâu so với các chi nhánh khác."
      filters={year && <YearSelect value={year} currentYear={clock.year ?? year} onChange={setYear} />}
    >
      <MetricStrip>
        <Metric lead label={`Doanh thu năm ${year ?? ''}`} value={total && formatMoney(total.revenue)} note={total && `${formatNumber(total.invoices)} hóa đơn`} state={state} />
        <Metric label="Từ gói dịch vụ" value={total && formatMoney(total.packageRevenue)} note={total && share(total.packageRevenue, total.revenue)} state={state} />
        <Metric label="Từ sản phẩm" value={total && formatMoney(total.productRevenue)} note={total && share(total.productRevenue, total.revenue)} state={state} />
        <Metric label="Tháng cao nhất" value={best && `Tháng ${best.month}`} note={best && formatMoney(best.revenue)} state={metricState(branch, Boolean(best))} />
      </MetricStrip>

      <Panel
        id="monthly" title="Doanh thu theo tháng" query={branch} period={(d) => `Năm ${d.year}`}
        isEmpty={(d) => d.months.length === 0 && !d.total} emptyTitle={`Chưa có số liệu doanh thu cho năm ${year}`} emptyBody="Chọn một năm khác. Không có dòng nào nghĩa là chưa có số liệu, không phải doanh thu bằng 0."
        note="Số liệu quý và cả năm là các dòng tổng hợp riêng của báo cáo. Chúng thể hiện cùng một khoản doanh thu ở cấp khác, không cộng thêm vào số liệu tháng."
      >
        {(d) => (
          <>
            <ColumnChart key={d.year} ariaLabel={`Doanh thu theo tháng năm ${d.year}, chia theo gói dịch vụ và sản phẩm`} data={monthlyChartData(d)} series={REVENUE_SERIES} yFormat={formatCompactMoney} valueFormat={formatMoney} totalLabel="Doanh thu" height={280} />
            <DataTable caption="Doanh thu theo tháng" rowKey={(r) => r.label} columns={PERIOD_COLUMNS} rows={d.months.map((m) => ({ ...m, label: `Tháng ${m.month}` }))} rowClass={(r) => (best && r.month === best.month ? 'is-current' : undefined)} />
            {d.quarters.length > 0 && (
              <details className="disclosure">
                <summary>Theo quý và cả năm</summary>
                <DataTable caption="Doanh thu theo quý và cả năm" rowKey={(r) => r.label} columns={PERIOD_COLUMNS} rows={[...d.quarters.map((q) => ({ ...q, label: `Quý ${q.quarter}` })), ...(d.total ? [{ ...d.total, label: `Cả năm ${d.year}` }] : [])]} />
              </details>
            )}
          </>
        )}
      </Panel>

      <Panel
        id="comparison" title="So sánh các chi nhánh" query={comparison} period={(d) => `Tháng ${d.fromMonth} đến tháng ${d.toMonth} năm ${d.year}`}
        filters={(
          <>
            <MonthSelect label="Từ tháng" value={range.from} onChange={(from) => setRange({ ...range, from })} />
            <MonthSelect label="Đến tháng" value={range.to} onChange={(to) => setRange({ ...range, to })} />
          </>
        )}
        isEmpty={(d) => d.branches.length === 0} emptyTitle="Không có chi nhánh nào trong kết quả"
        note="Hạng và tỷ trọng tính trên doanh thu của mọi chi nhánh trong khoảng tháng đã chọn."
      >
        {(d) => (
          <>
            <dl className="facts">
              <div><dt>Tổng hệ thống trong khoảng</dt><dd className="numeric">{formatMoney(d.systemTotal ?? 0)}</dd></div>
              {mine && <div><dt>Chi nhánh đang chọn</dt><dd className="numeric">Hạng {mine.rank}/{d.branches.length}</dd></div>}
              {mine && <div><dt>Tỷ trọng</dt><dd className="numeric">{mine.sharePercent == null ? 'Không tính được' : formatPercentValue(mine.sharePercent)}</dd></div>}
            </dl>
            <BarList ranked ariaLabel="Doanh thu theo chi nhánh, xếp theo hạng" valueFormat={formatCompactMoney} rows={d.branches.map((b) => ({ key: b.branchId, rank: b.rank, label: b.branchName, sub: b.branchId, value: b.revenue, mark: b.branchId === d.currentBranchId ? 'Đang chọn' : null }))} />
            <details className="disclosure">
              <summary>Bảng số liệu</summary>
              <DataTable
                caption="So sánh doanh thu các chi nhánh" rowKey={(b) => b.branchId} rowClass={(b) => (b.branchId === d.currentBranchId ? 'is-current' : undefined)} rows={d.branches}
                columns={[
                  { key: 'rank', label: 'Hạng', num: true, sortable: true },
                  { key: 'branchName', label: 'Chi nhánh', sortable: true, render: (b) => <>{b.branchName} <span className="supporting">{b.branchId}</span></> },
                  { key: 'revenue', label: 'Doanh thu', num: true, strong: true, sortable: true, render: (b) => formatMoney(b.revenue) },
                  { key: 'sharePercent', label: 'Tỷ trọng', num: true, render: (b) => (b.sharePercent == null ? 'Không tính được' : formatPercentValue(b.sharePercent)) },
                ]}
              />
            </details>
          </>
        )}
      </Panel>
      {!rangeValid && <Notice tone="warning">Tháng bắt đầu phải nhỏ hơn hoặc bằng tháng kết thúc.</Notice>}
    </ReportPage>
  );
}
