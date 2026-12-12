import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ColumnChart } from '../../components/charts/ColumnChart.jsx';
import { useClock } from '../../hooks/useClock.js';
import { useReport } from '../../hooks/managementQueries.js';
import { useSession } from '../../hooks/useSession.js';
import { formatCompactMoney, formatHour, formatLongDate, formatMoney, formatNumber, formatPercentValue } from '../../lib/format.js';
import { MANAGEMENT_SECTIONS, PATHS } from '../../routes/paths.js';
import { OCCUPANCY_SERIES, hourRange, occupancyChartData } from './reports/OperationsPage.jsx';
import { REVENUE_SERIES, monthlyChartData } from './reports/RevenuePage.jsx';
import { Metric, MetricStrip, Panel, ReportPage, metricState } from './reports/shared.jsx';

const to = (slug) => `${PATHS.management.root}/${slug}`;

/**
 * Tổng quan của quản lý chi nhánh: doanh thu, mức lấp đầy trong ngày và việc cần chú ý.
 * Chỉ gọi ba báo cáo (doanh thu chi nhánh, tỷ lệ lấp đầy hôm nay, tồn kho); cùng khóa truy vấn với các trang chi tiết
 * nên mở trang chi tiết không phải tải lại. Không có chỉ số nào ngoài số liệu của ba báo cáo đó.
 */
export default function ManagementHome() {
  const { session } = useSession();
  const clock = useClock();
  useEffect(() => { document.title = 'Tổng quan quản lý · FitLife Hub'; }, []);

  const revenue = useReport('revenue/branch', { year: clock.year }, Boolean(clock.year));
  const occupancy = useReport('operations/occupancy', { date: clock.today }, Boolean(clock.today));
  const inventory = useReport('inventory');

  const months = revenue.data?.months ?? [];
  const thisMonth = months.find((m) => m.month === clock.month) ?? null;
  const lastMonth = months.find((m) => m.month === clock.month - 1) ?? null;
  const hours = occupancy.data?.hours ?? [];
  const latest = hours[hours.length - 1] ?? null;
  const peak = occupancy.data?.peak ?? null;
  const low = (inventory.data?.items ?? []).filter((i) => i.belowMin).sort((a, b) => (a.stock - a.minStock) - (b.stock - b.minStock));

  return (
    <ReportPage title="Tổng quan" summary={`${session.user.branchName}${clock.today ? `, ${formatLongDate(clock.today)}` : ''}`}>
      <MetricStrip>
        <Metric lead label={`Doanh thu tháng ${clock.month ?? ''}`} value={thisMonth && formatMoney(thisMonth.revenue)} note={lastMonth ? `Tháng ${lastMonth.month}: ${formatMoney(lastMonth.revenue)}` : thisMonth && `${formatNumber(thisMonth.invoices)} hóa đơn`} state={metricState(revenue, Boolean(thisMonth))} />
        <Metric label="Mức sử dụng sức chứa gần nhất" tone={latest && latest.ratePercent > 100 ? 'warning' : undefined} value={latest && formatPercentValue(latest.ratePercent)} note={latest && `Khung ${hourRange(latest.hour)}, ${formatNumber(latest.present)} hội viên`} state={metricState(occupancy, Boolean(latest))} />
        <Metric label="Cao điểm hôm nay" tone={peak && peak.ratePercent > 100 ? 'warning' : undefined} value={peak && formatHour(peak.hour)} note={peak && `Sử dụng ${formatPercentValue(peak.ratePercent)}${peak.ratePercent > 100 ? ', vượt sức chứa' : ''}`} state={metricState(occupancy, Boolean(peak))} />
        <Metric label="Sản phẩm cần nhập thêm" tone={low.length > 0 ? 'warning' : undefined} value={inventory.data && formatNumber(inventory.data.belowMinCount)} note={inventory.data && `trên ${formatNumber(inventory.data.items.length)} sản phẩm`} state={metricState(inventory, Boolean(inventory.data?.items.length))} />
      </MetricStrip>

      <Panel
        id="home-revenue" title="Doanh thu theo tháng" query={revenue} period={(d) => `Năm ${d.year}`} wide
        isEmpty={(d) => d.months.length === 0} emptyTitle="Chưa có số liệu doanh thu cho năm nay"
        filters={<Link className="panel__more" to={to('doanh-thu')}>Xem báo cáo doanh thu</Link>}
      >
        {(d) => <ColumnChart ariaLabel={`Doanh thu theo tháng năm ${d.year}, chia theo gói dịch vụ và sản phẩm`} data={monthlyChartData(d)} series={REVENUE_SERIES} yFormat={formatCompactMoney} valueFormat={formatMoney} totalLabel="Doanh thu" height={260} />}
      </Panel>

      <div className="panelgrid">
        <Panel
          id="home-occupancy" title="Mức sử dụng sức chứa theo giờ" query={occupancy}
          isEmpty={(d) => d.hours.length === 0} emptyTitle="Hôm nay chưa có số liệu sức chứa" emptyBody="Số liệu xuất hiện sau khung giờ mở cửa đầu tiên."
          filters={<Link className="panel__more" to={to('van-hanh')}>Xem lưu lượng</Link>}
          note="Số liệu theo từng khung giờ đã qua và khung giờ hiện tại; không phải số người có mặt tức thời."
        >
          {(d) => <ColumnChart ariaLabel="Tỷ lệ sử dụng sức chứa theo giờ hôm nay" data={occupancyChartData(d)} series={OCCUPANCY_SERIES} yFormat={(v) => `${v}%`} valueFormat={formatPercentValue} reference={{ value: 100, label: 'Sức chứa 100%' }} height={220} />}
        </Panel>

        <Panel
          id="home-attention" title="Sản phẩm cần nhập thêm" query={inventory}
          filters={<Link className="panel__more" to={to('ton-kho')}>Xem tồn kho</Link>}
        >
          {() => (low.length === 0 ? (
            <p className="attention__clear">Không có sản phẩm nào dưới ngưỡng tồn tối thiểu.</p>
          ) : (
            <ul className="attention">
              {low.slice(0, 5).map((item) => (
                <li key={item.productId}>
                  <span className="attention__name">{item.name}</span>
                  <span className="attention__figure"><strong className="tabular">{formatNumber(item.stock)}</strong> / tối thiểu {formatNumber(item.minStock)}</span>
                </li>
              ))}
              {low.length > 5 && <li className="attention__more">và {formatNumber(low.length - 5)} sản phẩm khác cần nhập thêm</li>}
            </ul>
          ))}
        </Panel>
      </div>

      <nav className="reportnav" aria-label="Báo cáo chi tiết">
        <h2 className="panel__title">Báo cáo chi tiết</h2>
        <ul className="reportnav__list">
          {MANAGEMENT_SECTIONS.map((section) => (
            <li key={section.slug}>
              <Link className="reportnav__item" to={to(section.slug)}>
                <span className="reportnav__name">{section.name}</span>
                <span className="reportnav__summary">{section.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </ReportPage>
  );
}
