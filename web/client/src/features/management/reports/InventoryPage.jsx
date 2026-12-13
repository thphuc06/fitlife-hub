import { useEffect, useState } from 'react';
import { useReport } from '../../../hooks/managementQueries.js';
import { formatNumber } from '../../../lib/format.js';
import { DataTable, Metric, MetricStrip, Panel, ReportPage, Segmented, metricState } from './shared.jsx';

/** Mức tồn so với ngưỡng tối thiểu: thanh mảnh có vạch ngưỡng, luôn kèm hai con số. */
function StockLevel({ item }) {
  const scale = Math.max(item.stock, item.minStock, 1) * 1.25;
  return (
    <span className={`stock ${item.belowMin ? 'is-low' : ''}`} aria-hidden="true">
      <span className="stock__bar" style={{ '--p': item.stock / scale }} />
      <span className="stock__min" style={{ '--p': item.minStock / scale }} />
    </span>
  );
}

export default function InventoryPage() {
  useEffect(() => { document.title = 'Tồn kho · FitLife Hub'; }, []);
  const inventory = useReport('inventory');
  const [view, setView] = useState('all');
  const items = inventory.data?.items ?? [];
  const low = items.filter((i) => i.belowMin).sort((a, b) => (a.stock - a.minStock) - (b.stock - b.minStock));
  const rows = view === 'low' ? low : items;

  return (
    <ReportPage title="Tồn kho" summary="Theo dõi số lượng hiện có, mức tồn tối thiểu và sản phẩm cần bổ sung.">
      <MetricStrip>
        <Metric lead label="Sản phẩm cần nhập thêm" tone={low.length > 0 ? 'warning' : undefined} value={inventory.data && formatNumber(inventory.data.belowMinCount)} note={inventory.data && `trên ${formatNumber(items.length)} sản phẩm của chi nhánh`} state={metricState(inventory, items.length > 0)} />
        {inventory.data && items.length > 0 && low.length === 0
          ? <Metric text label="Cần bổ sung nhiều nhất" value="Không có" note="Mọi sản phẩm đều đủ hàng" />
          : <Metric text label="Cần bổ sung nhiều nhất" value={low[0]?.name} note={low[0] && `Tồn ${formatNumber(low[0].stock)}, tối thiểu ${formatNumber(low[0].minStock)}`} state={metricState(inventory, low.length > 0)} />}
      </MetricStrip>

      <Panel
        id="inventory" title="Tồn kho theo sản phẩm" query={inventory}
        filters={<Segmented label="Hiển thị" value={view} onChange={setView} options={[{ value: 'all', label: `Tất cả (${items.length})` }, { value: 'low', label: `Cần nhập thêm (${low.length})` }]} />}
        isEmpty={(d) => d.items.length === 0} emptyTitle="Chi nhánh này chưa có sản phẩm nào trong kho"
        note="Mức tồn tối thiểu được quy định riêng cho từng sản phẩm tại mỗi chi nhánh. Nếu tồn hiện tại thấp hơn mức này, sản phẩm cần nhập thêm. Vạch đứng trên thanh biểu thị mức tối thiểu."
      >
        {() => (
          <DataTable
            key={view} caption="Tồn kho theo sản phẩm" pageSize={15} unit="sản phẩm" searchKeys={['name', 'productId']} searchLabel="Tìm theo tên hoặc mã sản phẩm" rowKey={(i) => i.productId} rows={rows} rowClass={(i) => (i.belowMin ? 'is-alert' : undefined)}
            columns={[
              { key: 'productId', label: 'Mã', hideNarrow: true, render: (i) => <span className="tabular">{i.productId}</span> },
              { key: 'name', label: 'Sản phẩm', sortable: true, render: (i) => <>{i.name} <span className="supporting only-narrow">{i.productId}</span></> },
              { key: 'stock', label: 'Tồn hiện tại', num: true, strong: true, sortable: true, render: (i) => formatNumber(i.stock) },
              { key: 'minStock', label: 'Tồn tối thiểu', num: true, sortable: true, render: (i) => formatNumber(i.minStock) },
              { key: 'level', label: 'So với mức tối thiểu', hideNarrow: true, render: (i) => <StockLevel item={i} /> },
              { key: 'belowMin', label: 'Tình trạng', sortable: true, value: (i) => (i.belowMin ? 0 : 1), render: (i) => (i.belowMin ? <span className="tag tag--warning">Cần nhập thêm</span> : <span className="tag tag--success">Đủ hàng</span>) },
            ]}
          />
        )}
      </Panel>
    </ReportPage>
  );
}
