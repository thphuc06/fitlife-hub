import { useEffect, useState } from 'react';
import { Dialog } from '../../components/Dialog.jsx';
import { EmptyState, ErrorNotice, LoadingBlock, Notice } from '../../components/States.jsx';
import { useInvoiceDetail, useInvoices } from '../../hooks/memberQueries.js';
import { addDays, browserToday, formatDateTime, formatMoney, formatPercent } from '../../lib/format.js';

const PRESETS = [{ key: '30', label: '30 ngày', days: 30 }, { key: '90', label: '90 ngày', days: 90 }, { key: '365', label: '12 tháng', days: 365 }, { key: 'custom', label: 'Tùy chọn' }];
const METHODS = ['Tiền mặt', 'VNPay', 'Thẻ'];

function InvoiceDialog({ invoice, onClose }) {
  const detail = useInvoiceDetail(invoice);
  if (!invoice) return null;
  return (
    <Dialog open wide onClose={onClose} title={`Hóa đơn số ${invoice.id}`}>
      <dl className="summary">
        <div><dt className="label">Thời điểm lập</dt><dd>{formatDateTime(invoice.issuedAt)}</dd></div>
        <div><dt className="label">Chi nhánh</dt><dd>{invoice.branchName ?? invoice.branchId}</dd></div>
        <div><dt className="label">Thanh toán</dt><dd>{invoice.paymentMethod}</dd></div>
      </dl>
      {detail.isLoading && <LoadingBlock label="Đang tải chi tiết hóa đơn" lines={3} />}
      <ErrorNotice error={detail.error} onRetry={detail.refetch} compact />
      {detail.data && (
        <>
          <table className="datatable datatable--lines">
            <thead><tr><th scope="col">Nội dung</th><th scope="col" className="num">Đơn giá</th><th scope="col" className="num">Số lượng</th><th scope="col" className="num">Thực trả</th></tr></thead>
            <tbody>
              {detail.data.lines.map((line) => (
                <tr key={line.line}>
                  <th scope="row" data-label="Nội dung"><span className="tag tag--neutral">{line.kind}</span> {line.name}</th>
                  <td data-label="Đơn giá" className="num tabular">{formatMoney(line.unitPrice)}</td>
                  <td data-label="Số lượng" className="num tabular">{line.quantity}</td>
                  <td data-label="Thực trả" className="num tabular">{formatMoney(line.amountPaid)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="totals">
            <div><dt>Tổng theo đơn giá</dt><dd className="tabular">{formatMoney(detail.data.listTotal)}</dd></div>
            <div><dt>Tỷ lệ giảm giá của hóa đơn</dt><dd className="tabular">{formatPercent(invoice.discountRate)}</dd></div>
            <div className="totals__grand"><dt>Tổng thanh toán</dt><dd className="numeric">{formatMoney(invoice.total)}</dd></div>
          </dl>
        </>
      )}
    </Dialog>
  );
}

export default function InvoicesPage() {
  const today = browserToday();
  const [preset, setPreset] = useState('90');
  const [custom, setCustom] = useState({ from: addDays(today, -90), to: today });
  const [method, setMethod] = useState('');
  const [opened, setOpened] = useState(null);

  useEffect(() => { document.title = 'Hóa đơn · FitLife Hub'; }, []);

  const days = PRESETS.find((p) => p.key === preset)?.days;
  const filters = days ? { from: addDays(today, -days), to: today, method } : { ...custom, method };
  const rangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);
  const invoices = useInvoices(filters);

  return (
    <div className="page">
      <header className="pagehead">
        <h1 className="page-title">Hóa đơn</h1>
      </header>

      <form className="filters" onSubmit={(e) => e.preventDefault()} aria-label="Bộ lọc hóa đơn">
        <fieldset className="filters__range">
          <legend className="field__label">Khoảng thời gian</legend>
          <div className="segmented segmented--compact">
            {PRESETS.map((p) => (
              <button key={p.key} type="button" aria-pressed={preset === p.key} className={`segmented__item ${preset === p.key ? 'is-active' : ''}`} onClick={() => setPreset(p.key)}>{p.label}</button>
            ))}
          </div>
        </fieldset>
        {preset === 'custom' && (
          <div className="filters__dates">
            <label className="field"><span className="field__label">Từ ngày</span><input className="input" type="date" value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
            <label className="field"><span className="field__label">Đến ngày</span><input className="input" type="date" value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
          </div>
        )}
        <label className="field filters__method">
          <span className="field__label">Phương thức thanh toán</span>
          <select className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="">Tất cả</option>
            {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
      </form>

      {rangeInvalid && <Notice tone="warning">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</Notice>}
      {invoices.isLoading && <LoadingBlock label="Đang tải hóa đơn" lines={5} />}
      {invoices.error && <ErrorNotice error={invoices.error} onRetry={invoices.refetch} />}

      {invoices.data && (invoices.data.invoices.length === 0 ? (
        <EmptyState title="Không có hóa đơn trong khoảng đã chọn">Thử mở rộng khoảng thời gian hoặc bỏ lọc phương thức thanh toán.</EmptyState>
      ) : (
        <>
          {invoices.data.mayHaveMore && <Notice tone="warning">Danh sách đã chạm giới hạn {invoices.data.limit} hóa đơn gần nhất. Thu hẹp khoảng thời gian để xem các hóa đơn cũ hơn.</Notice>}
          <table className="datatable datatable--click datatable--compact">
            <thead><tr><th scope="col">Thời điểm</th><th scope="col">Số hóa đơn</th><th scope="col">Chi nhánh</th><th scope="col">Thanh toán</th><th scope="col" className="num">Giảm giá</th><th scope="col" className="num">Tổng thanh toán</th><th scope="col"><span className="visually-hidden">Chi tiết</span></th></tr></thead>
            <tbody>
              {invoices.data.invoices.map((inv) => (
                <tr key={inv.id}>
                  <th scope="row" className="tabular row-lead">{formatDateTime(inv.issuedAt)}</th>
                  <td className="tabular row-meta"><span className="only-narrow">Số </span>{inv.id}<span className="only-narrow">, {inv.branchName ?? inv.branchId}, {inv.paymentMethod}{inv.discountRate > 0 ? `, giảm giá ${formatPercent(inv.discountRate)}` : ''}</span></td>
                  <td className="hide-narrow">{inv.branchName ?? inv.branchId}</td>
                  <td className="hide-narrow">{inv.paymentMethod}</td>
                  <td className="num tabular hide-narrow">{formatPercent(inv.discountRate)}</td>
                  <td className="num tabular datatable__strong row-side">{formatMoney(inv.total)}</td>
                  <td className="datatable__action row-extra"><button type="button" className="btn btn--quiet btn--sm" onClick={() => setOpened(inv)} aria-label={`Xem chi tiết hóa đơn số ${inv.id}`}>Xem chi tiết</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="supporting page__foot">Hiển thị tối đa {invoices.data.limit} hóa đơn gần nhất trong khoảng đã chọn. Tổng thanh toán là số tiền sau giảm giá.</p>
        </>
      ))}

      <InvoiceDialog invoice={opened} onClose={() => setOpened(null)} />
    </div>
  );
}
