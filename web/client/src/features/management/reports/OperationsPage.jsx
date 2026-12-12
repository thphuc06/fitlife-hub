import { useEffect, useState } from 'react';
import { ColumnChart } from '../../../components/charts/ColumnChart.jsx';
import { useClock } from '../../../hooks/useClock.js';
import { useReport } from '../../../hooks/managementQueries.js';
import { formatHour, formatLongDate, formatNumber, formatPercentValue } from '../../../lib/format.js';
import { DataTable, DayFilter, Metric, MetricStrip, Panel, ReportPage, metricState } from './shared.jsx';

const INK = 'var(--chart-ink)';
export const hourRange = (hour) => `${formatHour(hour)} đến ${formatHour(hour + 1)}`;
export const occupancyChartData = (d) => d.hours.map((h) => ({ key: h.hour, label: `${h.hour}h`, tooltipLabel: hourRange(h.hour), values: { rate: h.ratePercent } }));
export const OCCUPANCY_SERIES = [{ key: 'rate', name: 'Tỷ lệ sử dụng sức chứa', color: INK }];

export default function OperationsPage() {
  const clock = useClock();
  const [date, setDate] = useState(null);
  useEffect(() => { document.title = 'Lưu lượng hội viên · FitLife Hub'; }, []);
  const day = date ?? clock.today;
  const checkIns = useReport('operations/check-ins', { date: day }, Boolean(day));
  const occupancy = useReport('operations/occupancy', { date: day }, Boolean(day));

  const totals = checkIns.data?.totals ?? null;
  const busiest = checkIns.data?.byHour.reduce((top, h) => (top == null || h.visits > top.visits ? h : top), null) ?? null;
  const peak = occupancy.data?.peak ?? null;
  const hasVisits = Boolean(totals && checkIns.data.rows.length > 0);
  const period = day ? formatLongDate(day) : null;

  return (
    <ReportPage
      title="Lưu lượng hội viên"
      summary="Trong ngày đã chọn, chi nhánh đón bao nhiêu lượt, đông nhất lúc nào, và có lúc nào vượt sức chứa."
      filters={day && <DayFilter value={day} today={clock.today} onChange={setDate} />}
    >
      <MetricStrip>
        <Metric lead label="Lượt đến tập" value={totals && formatNumber(totals.visits)} note={totals && `${formatNumber(totals.members)} hội viên`} state={metricState(checkIns, hasVisits)} />
        <Metric label="Giờ đông nhất" value={busiest && formatHour(busiest.hour)} note={busiest && `${formatNumber(busiest.visits)} lượt vào trong giờ`} state={metricState(checkIns, hasVisits && Boolean(busiest))} />
        <Metric label="Tỷ lệ sử dụng sức chứa cao nhất" tone={peak && peak.ratePercent > 100 ? 'warning' : undefined} value={peak && formatPercentValue(peak.ratePercent)} note={peak && `${hourRange(peak.hour)}${peak.ratePercent > 100 ? ', vượt sức chứa' : ''}`} state={metricState(occupancy, Boolean(peak))} />
      </MetricStrip>

      <div className="panelgrid">
        <Panel
          id="check-ins" title="Lượt đến tập theo giờ" query={checkIns} period={period}
          isEmpty={(d) => d.rows.length === 0} emptyTitle="Không có lượt đến tập nào trong ngày này" emptyBody="Chọn một ngày khác, hoặc đổi chi nhánh ở đầu trang."
          note="Mỗi cột là số lượt vào cửa trong giờ đó, không phải số người đang có mặt."
        >
          {(d) => (
            <ColumnChart key={d.date} ariaLabel={`Số lượt đến tập theo giờ vào, ${formatLongDate(d.date)}`} data={d.byHour.map((h) => ({ key: h.hour, label: `${h.hour}h`, tooltipLabel: `Giờ vào ${formatHour(h.hour)}`, values: { visits: h.visits } }))} series={[{ key: 'visits', name: 'Lượt đến tập', color: 'var(--chart-a)' }]} yFormat={formatNumber} valueFormat={formatNumber} />
          )}
        </Panel>

        <Panel
          id="occupancy" title="Tỷ lệ sử dụng sức chứa theo giờ" query={occupancy} period={period}
          isEmpty={(d) => d.hours.length === 0} emptyTitle="Chưa có số liệu sử dụng sức chứa cho ngày này" emptyBody="Chỉ có số liệu cho những khung giờ đã được tổng hợp."
          note="Tỷ lệ = số hội viên khác nhau có mặt trong khung giờ / sức chứa chi nhánh × 100%. Có thể vượt 100%; không phải số người có mặt tức thời."
        >
          {(d) => (
            <ColumnChart key={d.date} ariaLabel={`Tỷ lệ sử dụng sức chứa theo giờ, ${formatLongDate(d.date)}`} data={occupancyChartData(d)} series={OCCUPANCY_SERIES} yFormat={(v) => `${v}%`} valueFormat={formatPercentValue} reference={{ value: 100, label: 'Sức chứa 100%' }} />
          )}
        </Panel>
      </div>

      <Panel id="hours" title="Số liệu theo khung giờ" query={occupancy} period={period} isEmpty={(d) => d.hours.length === 0 && !hasVisits} emptyTitle="Chưa có số liệu theo giờ cho ngày này">
        {(d) => {
          const visitsByHour = new Map((checkIns.data?.byHour ?? []).map((h) => [h.hour, h]));
          const hours = [...new Set([...d.hours.map((h) => h.hour), ...visitsByHour.keys()])].sort((a, b) => a - b);
          const rows = hours.map((hour) => ({ hour, ...(d.hours.find((h) => h.hour === hour) ?? { present: null, ratePercent: null }), visits: visitsByHour.get(hour)?.visits ?? null }));
          return (
            <DataTable
              caption="Lượt đến tập và mức sử dụng sức chứa theo giờ" compact rowKey={(r) => r.hour} rows={rows} rowClass={(r) => (r.ratePercent > 100 ? 'is-alert' : undefined)}
              columns={[
                { key: 'hour', label: 'Khung giờ', sortable: true, nowrap: true, render: (r) => <span className="tabular">{hourRange(r.hour)}</span> },
                { key: 'visits', label: 'Lượt đến tập', num: true, sortable: true, render: (r) => (r.visits == null ? '' : formatNumber(r.visits)) },
                { key: 'present', label: 'Hội viên có mặt', num: true, sortable: true, render: (r) => (r.present == null ? '' : formatNumber(r.present)) },
                { key: 'ratePercent', label: 'Tỷ lệ sử dụng sức chứa', num: true, strong: true, sortable: true, render: (r) => (r.ratePercent == null ? '' : formatPercentValue(r.ratePercent)) },
                { key: 'flag', label: 'Ghi chú', render: (r) => (r.ratePercent > 100 ? <span className="tag tag--warning">Vượt sức chứa</span> : '') },
              ]}
            />
          );
        }}
      </Panel>

      <Panel id="visitors" title="Danh sách hội viên đến tập" query={checkIns} period={period} isEmpty={(d) => d.rows.length === 0} emptyTitle="Không có lượt đến tập nào trong ngày này">
        {(d) => (
          <DataTable
            caption="Hội viên đến tập theo giờ" compact pageSize={15} unit="dòng" searchKeys={['memberName', 'memberId']} searchLabel="Tìm theo tên hoặc mã hội viên" rowKey={(r) => `${r.hour}-${r.memberId}`} rows={d.rows}
            columns={[
              { key: 'hour', label: 'Giờ vào', sortable: true, render: (r) => <span className="tabular">{formatHour(r.hour)}</span> },
              { key: 'memberName', label: 'Họ tên', sortable: true },
              { key: 'memberId', label: 'Mã hội viên', num: true },
              { key: 'visits', label: 'Số lượt', num: true, sortable: true },
            ]}
          />
        )}
      </Panel>
    </ReportPage>
  );
}
