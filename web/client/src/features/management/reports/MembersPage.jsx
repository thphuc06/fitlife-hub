import { useEffect, useState } from 'react';
import { useReport } from '../../../hooks/managementQueries.js';
import { formatDate, formatNumber, formatPercentValue } from '../../../lib/format.js';
import { DataTable, Metric, MetricStrip, Panel, ReportPage, Segmented, metricState } from './shared.jsx';

const TIER_COLOR = { Silver: 'var(--tier-silver)', Gold: 'var(--tier-gold)', Platinum: 'var(--tier-platinum)' };


// Vòng phân bổ dùng số hội viên thực tế; bảng cạnh biểu đồ cung cấp số và nhãn chính xác.
function TierDonut({ tiers, total }) {
  const count = tiers.reduce((sum, tier) => sum + Math.max(0, Number(tier.members) || 0), 0);
  let offset = 0;
  const segments = tiers.map((tier) => {
    const share = count > 0 ? Math.max(0, Number(tier.members) || 0) / count * 100 : 0;
    const segment = { ...tier, share, offset };
    offset += share;
    return segment;
  });
  return (
    <figure className="tier-donut" aria-label="Biểu đồ cơ cấu hạng hội viên">
      <svg viewBox="0 0 220 220" role="img" aria-label="Tỷ trọng hội viên theo từng hạng; số liệu chi tiết ở bảng bên cạnh">
        <circle cx="110" cy="110" r="84" fill="none" stroke="var(--report-line)" strokeWidth="27" />
        {segments.filter(t => t.share > 0).map(t => <circle key={t.tier} cx="110" cy="110" r="84" pathLength="100" fill="none" stroke={TIER_COLOR[t.tier] ?? 'var(--tier-other)'} strokeWidth="27" strokeDasharray={`${t.share} ${100 - t.share}`} strokeDashoffset={-t.offset} transform="rotate(-90 110 110)"><title>{t.tier}: {formatNumber(t.members)} hội viên</title></circle>)}
      </svg>
      <div className="tier-donut__center" aria-hidden="true"><strong className="numeric">{formatNumber(total)}</strong><span>Tổng hội viên</span></div>
    </figure>
  );
}

export default function MembersPage() {
  useEffect(() => { document.title = 'Hội viên & hạng thành viên · FitLife Hub'; }, []);
  const tiers = useReport('members/tier-distribution');
  const reminders = useReport('members/renewal-reminders');
  const [list, setList] = useState('expiring');

  const expiring = reminders.data?.expiring ?? [];
  const inactive = reminders.data?.inactive ?? [];

  return (
    <ReportPage title="Hội viên & hạng thành viên" summary="Theo dõi cơ cấu hạng thành viên và các nhóm hội viên cần được chăm sóc.">
      <MetricStrip>
        <Metric lead label="Tổng hội viên" value={tiers.data && formatNumber(tiers.data.totalMembers)} note="Toàn hệ thống" state={metricState(tiers, Boolean(tiers.data?.tiers.length))} />
        <Metric label="Gói hết hạn trong 7 ngày" tone={expiring.length > 0 ? 'warning' : undefined} value={formatNumber(expiring.length)} note="Chưa có gói cùng loại nối tiếp" state={metricState(reminders)} />
        <Metric label="Chưa đến tập trong 30 ngày" value={formatNumber(inactive.length)} note="Vẫn còn gói đang hiệu lực" state={metricState(reminders)} />
      </MetricStrip>

      <Panel id="tiers" title="Phân bổ hội viên theo hạng" query={tiers} isEmpty={(d) => d.tiers.length === 0} emptyTitle="Không có hạng nào trong kết quả" note="Hạng được xét theo tổng chi tiêu 12 tháng gần nhất của từng hội viên.">
        {(d) => (
          <div className="tier-analysis">
            <TierDonut tiers={d.tiers} total={d.totalMembers} />
            <div className="tier-analysis__details">
              <h3 className="report-subtitle">Chi tiết theo hạng</h3>
              <DataTable
                caption="Phân bổ hội viên theo hạng" compact rowKey={(t) => t.tier} rows={d.tiers}
                columns={[
                  { key: 'tier', label: 'Hạng thành viên', render: (t) => <span className="report-tier-name"><span className="report-tier-dot" style={{ background: TIER_COLOR[t.tier] ?? 'var(--tier-other)' }} aria-hidden="true" />{t.tier}</span> },
                  { key: 'members', label: 'Số hội viên', num: true, strong: true, render: (t) => formatNumber(t.members) },
                  { key: 'sharePercent', label: 'Tỷ lệ', num: true, render: (t) => (t.sharePercent == null ? 'Không tính được' : formatPercentValue(t.sharePercent)) },
                ]}
              />
            </div>
          </div>
        )}
      </Panel>

      <Panel
        id="reminders" title="Chăm sóc hội viên" query={reminders}
        filters={<Segmented label="Danh sách" value={list} onChange={setList} options={[{ value: 'expiring', label: `Gói cần gia hạn (${expiring.length})` }, { value: 'inactive', label: `Chưa đến tập (${inactive.length})` }]} />}
        isEmpty={(d) => d.expiring.length === 0 && d.inactive.length === 0} emptyTitle="Không có hội viên thuộc hai nhóm chăm sóc"
        note="Dùng thông tin liên hệ để hỗ trợ gia hạn hoặc mời hội viên quay lại tập."
      >
        {() => (<><p className="report-context">{list === 'expiring' ? 'Gói hết hạn trong 7 ngày tới và chưa có gói cùng loại nối tiếp.' : 'Hội viên còn gói hiệu lực nhưng không đến tập trong 30 ngày gần nhất.'}</p>{list === 'expiring' ? (
          <DataTable
            key="expiring" caption="Gói hết hạn trong 7 ngày tới" pageSize={12} unit="hội viên" searchKeys={['name', 'memberId', 'phone']} searchLabel="Tìm theo tên, mã hoặc số điện thoại" rowKey={(r) => `${r.memberId}-${r.packageType}-${r.endDate}`} rows={expiring}
            columns={[
              { key: 'memberId', label: 'Mã', num: true, hideNarrow: true },
              { key: 'name', label: 'Họ tên', sortable: true, render: (r) => <>{r.name} <span className="supporting only-narrow">Mã {r.memberId}</span></> },
              { key: 'phone', label: 'Số điện thoại', render: (r) => <span className="tabular">{r.phone}</span> },
              { key: 'packageType', label: 'Loại gói', sortable: true },
              { key: 'endDate', label: 'Ngày hết hạn', sortable: true, render: (r) => <span className="tabular">{formatDate(r.endDate)}</span> },
              { key: 'daysLeft', label: 'Còn lại', num: true, strong: true, sortable: true, render: (r) => <span className="report-days">{r.daysLeft === 0 ? 'Hôm nay' : `${r.daysLeft} ngày`}</span> },
            ]}
          />
        ) : (
          <DataTable
            key="inactive" caption="Hội viên có gói đang hiệu lực nhưng 30 ngày chưa check-in" compact pageSize={12} unit="hội viên" searchKeys={['name', 'memberId', 'phone']} searchLabel="Tìm theo tên, mã hoặc số điện thoại" rowKey={(r) => r.memberId} rows={inactive}
            columns={[
              { key: 'memberId', label: 'Mã', num: true },
              { key: 'name', label: 'Họ tên', sortable: true },
              { key: 'phone', label: 'Số điện thoại', render: (r) => <span className="tabular">{r.phone}</span> },
            ]}
          />
        )}</>)}
      </Panel>
    </ReportPage>
  );
}
