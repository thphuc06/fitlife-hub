import { useEffect, useState } from 'react';
import { BarList } from '../../../components/charts/BarList.jsx';
import { DateField } from '../../../components/DateField.jsx';
import { Notice } from '../../../components/States.jsx';
import { useClock } from '../../../hooks/useClock.js';
import { useReport } from '../../../hooks/managementQueries.js';
import { addDays, formatCompactMoney, formatDate, formatMoney, formatNumber } from '../../../lib/format.js';
import { DataTable, Metric, MetricStrip, Panel, ReportPage, metricState } from './shared.jsx';

export default function SalesPage() {
  const clock = useClock();
  const [custom, setCustom] = useState(null);
  useEffect(() => { document.title = 'Hiệu quả bán hàng · FitLife Hub'; }, []);
  const range = custom ?? (clock.today ? { from: addDays(clock.today, -29), to: clock.today } : null);
  const rangeValid = Boolean(range) && range.from <= range.to;
  const products = useReport('sales/top-products', range ?? {}, rangeValid);
  const packages = useReport('sales/top-packages');

  const topProduct = products.data?.products[0] ?? null;
  const topPackage = packages.data?.packages[0] ?? null;

  return (
    <ReportPage title="Hiệu quả bán hàng" summary="Sản phẩm nào bán chạy nhất tại chi nhánh, và gói dịch vụ nào đang dẫn đầu doanh thu của cả hệ thống.">
      <MetricStrip>
        <Metric text lead label="Sản phẩm bán chạy nhất của chi nhánh" value={topProduct?.name} note={topProduct && `${formatNumber(topProduct.quantity)} sản phẩm, ${formatMoney(topProduct.revenue)}`} state={metricState(products, Boolean(topProduct))} />
        <Metric text label="Gói dẫn đầu toàn hệ thống" value={topPackage?.name} note={topPackage && `${formatNumber(topPackage.sales)} lượt bán, ${formatMoney(topPackage.revenue)}`} state={metricState(packages, Boolean(topPackage))} />
      </MetricStrip>

      <Panel
        id="top-products" title="Sản phẩm bán chạy" query={products}
        period={(d) => `${formatDate(d.from)} đến hết ${formatDate(d.to)}`}
        filters={range && (
          <>
            <DateField label="Từ ngày" value={range.from} max={range.to} onChange={(from) => setCustom({ ...range, from })} />
            <DateField label="Đến hết ngày" value={range.to} min={range.from} onChange={(to) => setCustom({ ...range, to })} />
          </>
        )}
        isEmpty={(d) => d.products.length === 0} emptyTitle="Không có sản phẩm nào được bán trong khoảng đã chọn" emptyBody="Thử mở rộng khoảng ngày hoặc đổi chi nhánh."
        note={(d) => `Báo cáo trả tối đa ${d.limit} sản phẩm, xếp theo số lượng bán. Sản phẩm ngoài nhóm này không có trong bảng.`}
      >
        {(d) => (
          <div className="split">
            <BarList ranked ariaLabel="Số lượng bán theo sản phẩm" valueFormat={formatNumber} rows={d.products.map((p) => ({ key: p.productId, label: p.name, sub: p.productId, value: p.quantity }))} />
            <DataTable
              caption="Sản phẩm bán chạy" compact rowKey={(p) => p.productId} rows={d.products.map((p, index) => ({ ...p, rank: index + 1 }))}
              columns={[
                { key: 'rank', label: 'Hạng', num: true },
                { key: 'name', label: 'Sản phẩm', sortable: true },
                { key: 'quantity', label: 'Số lượng', num: true, strong: true, sortable: true, render: (p) => formatNumber(p.quantity) },
                { key: 'revenue', label: 'Doanh thu', num: true, sortable: true, render: (p) => formatMoney(p.revenue) },
              ]}
            />
          </div>
        )}
      </Panel>
      {range && !rangeValid && <Notice tone="warning">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</Notice>}

      <Panel
        id="top-packages" title="Gói dịch vụ doanh thu cao" query={packages}
        period={(d) => `${d.windowMonths} tháng gần nhất`}
        isEmpty={(d) => d.packages.length === 0} emptyTitle="Không có gói nào được bán trong 6 tháng gần nhất"
        note={(d) => `Báo cáo trả tối đa ${d.limit} gói, xếp theo doanh thu. Khoảng thời gian và phạm vi của báo cáo này là cố định.`}
      >
        {(d) => (
          <div className="split">
            <BarList ranked ariaLabel="Doanh thu theo gói dịch vụ" valueFormat={formatCompactMoney} rows={d.packages.map((p) => ({ key: p.packageId, label: p.name, sub: p.type, value: p.revenue }))} />
            <DataTable
              caption="Gói dịch vụ doanh thu cao" compact rowKey={(p) => p.packageId} rows={d.packages.map((p, index) => ({ ...p, rank: index + 1 }))}
              columns={[
                { key: 'rank', label: 'Hạng', num: true },
                { key: 'name', label: 'Gói dịch vụ', render: (p) => <>{p.name} <span className="supporting">{p.type}</span></> },
                { key: 'sales', label: 'Lượt bán', num: true, sortable: true, render: (p) => formatNumber(p.sales) },
                { key: 'revenue', label: 'Doanh thu', num: true, strong: true, sortable: true, render: (p) => formatMoney(p.revenue) },
              ]}
            />
          </div>
        )}
      </Panel>
    </ReportPage>
  );
}
