import { useMemo, useState } from 'react';
import { DateField } from '../../../components/DateField.jsx';
import { EmptyState, ErrorNotice, LoadingBlock } from '../../../components/States.jsx';
import { addDays, formatNumber } from '../../../lib/format.js';
import { pageSlice } from '../../../lib/chart.js';

/**
 * Khung của một trang báo cáo, theo năm cấp thông tin:
 *   1. ReportPage: tiêu đề, câu hỏi trang trả lời, bộ lọc chính
 *   2. MetricStrip: vài chỉ số cần nắm ngay
 *   3. Panel có biểu đồ   4. DataTable chi tiết   5. chú thích (note) về phạm vi, đơn vị, cách tổng hợp
 */
export function ReportPage({ title, summary, filters, children }) {
  return (
    <div className="rpage">
      <header className="rhead">
        <div className="rhead__titles">
          <h1 className="rhead__title">{title}</h1>
          {summary && <p className="rhead__summary">{summary}</p>}
        </div>
        {filters && <div className="rhead__filters" role="group" aria-label="Bộ lọc của trang">{filters}</div>}
      </header>
      {children}
    </div>
  );
}

/** Phạm vi thật của số liệu: chi nhánh đang chọn, hay toàn hệ thống. Kỳ báo cáo đi kèm nếu có. */
export function Scope({ scope, period }) {
  if (!scope && !period) return null;
  return (
    <p className="scope">
      {scope && (scope.type === 'branch'
        ? <span className="scope__chip">{scope.branchName ?? `Chi nhánh ${scope.branchId}`}</span>
        : <span className="scope__chip scope__chip--system">Toàn hệ thống</span>)}
      {period && <span className="scope__period">{period}</span>}
    </p>
  );
}

/** Hàng chỉ số chính. Chỉ dùng cho giá trị có trong kết quả báo cáo hoặc tính trực tiếp từ các dòng đang hiển thị. */
export function MetricStrip({ children, label = 'Chỉ số chính' }) {
  return <dl className="metrics" aria-label={label}>{children}</dl>;
}

/**
 * Một chỉ số. state: 'loading' | 'error' | 'empty' | undefined (có giá trị).
 * Khi chưa có số liệu, ô ghi rõ "Chưa có số liệu"; không bao giờ hiển thị số 0 thay cho dữ liệu thiếu.
 * text: giá trị là một cái tên (sản phẩm, gói), được phép xuống dòng; con số thì không.
 */
export function Metric({ label, value, note, lead = false, tone, state, text = false }) {
  return (
    <div className={`metric ${lead ? 'metric--lead' : ''} ${tone ? `metric--${tone}` : ''}`}>
      <dt className="metric__label">{label}</dt>
      <dd className="metric__value">
        {state === 'loading' && <span className="skeleton metric__skeleton" aria-label="Đang tải" />}
        {state === 'error' && <span className="metric__none">Không tải được</span>}
        {state === 'empty' && <span className="metric__none">Chưa có số liệu</span>}
        {!state && <span className={text ? 'numeric metric__text' : 'numeric'}>{value}</span>}
      </dd>
      {!state && note && <dd className="metric__note">{note}</dd>}
    </div>
  );
}

export const metricState = (query, hasValue = true) => {
  if (query.isLoading) return 'loading';
  if (query.error) return 'error';
  if (!query.data || !hasValue) return 'empty';
  return undefined;
};

/**
 * Một khối báo cáo trên nền trắng: tiêu đề, phạm vi, bộ lọc của riêng khối, rồi một trong bốn trạng thái
 * (đang tải, lỗi, rỗng, có dữ liệu) và chú thích. Khi đang tải hoặc lỗi, không hiển thị dữ liệu của bộ lọc trước.
 */
export function Panel({ id, title, query, period, filters, isEmpty, emptyTitle, emptyBody, note, children, wide = false }) {
  const data = query?.data;
  return (
    <section className={`panel ${wide ? 'panel--wide' : ''}`} aria-labelledby={`${id}-title`}>
      <header className="panel__head">
        <div className="panel__titles">
          <h2 id={`${id}-title`} className="panel__title">{title}</h2>
          {data && <Scope scope={data.scope} period={typeof period === 'function' ? period(data) : period} />}
        </div>
        {filters && <div className="panel__filters" role="group" aria-label={`Bộ lọc của ${title.toLowerCase()}`}>{filters}</div>}
      </header>
      <div className="panel__body">
        {query?.isLoading && <LoadingBlock label={`Đang tải ${title.toLowerCase()}`} lines={4} />}
        {query?.error && <ErrorNotice error={query.error} onRetry={query.refetch} />}
        {data && (isEmpty?.(data) ? <EmptyState title={emptyTitle}>{emptyBody}</EmptyState> : children(data))}
        {!query && children}
      </div>
      {data && note && <p className="panel__note">{typeof note === 'function' ? note(data) : note}</p>}
    </section>
  );
}

/** Chọn một ngày: lùi, tiến, về hôm nay và ô chọn ngày hiển thị kiểu Việt Nam. */
export function DayFilter({ value, today, onChange, label = 'Ngày', max }) {
  return (
    <div className="dayfilter">
      <DateField label={label} value={value} max={max} onChange={onChange} />
      <div className="dayfilter__steps">
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => onChange(addDays(value, -1))}>Hôm trước</button>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => onChange(addDays(value, 1))} disabled={Boolean(max) && value >= max}>Hôm sau</button>
        {today && value !== today && <button type="button" className="btn btn--quiet btn--sm" onClick={() => onChange(today)}>Về hôm nay</button>}
      </div>
    </div>
  );
}

export function YearSelect({ value, currentYear, onChange, label = 'Năm' }) {
  const years = [currentYear, currentYear - 1, currentYear - 2];
  return (
    <label className="field field--inline">
      <span className="field__label">{label}</span>
      <select className="select" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {(years.includes(value) ? years : [value, ...years]).map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
    </label>
  );
}

export function MonthSelect({ value, onChange, label = 'Tháng' }) {
  return (
    <label className="field field--inline">
      <span className="field__label">{label}</span>
      <select className="select" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Tháng {m}</option>)}
      </select>
    </label>
  );
}

/** Nhóm lựa chọn loại trừ nhau (ví dụ: chi nhánh đang chọn hay toàn hệ thống). */
export function Segmented({ label, options, value, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" className={`segmented__option ${value === option.value ? 'is-selected' : ''}`} aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

const compare = (a, b) => {
  if (a == null && b == null) return 0;
  if (a == null) return 1; // giá trị thiếu luôn nằm cuối
  if (b == null) return -1;
  return typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'vi');
};

/**
 * Bảng dữ liệu chi tiết. Tìm kiếm, sắp xếp và chia trang đều chạy trên các dòng ĐÃ TẢI; không có thao tác nào gọi lại máy chủ.
 * columns: [{ key, label, num?, sortable?, value?(row), render?(row), hideNarrow?, strong? }]
 */
export function DataTable({ caption, columns, rows, rowKey, pageSize = 0, searchKeys, searchLabel = 'Tìm trong bảng', compact = false, rowClass, unit = 'dòng', defaultSort = null }) {
  const [sort, setSort] = useState(defaultSort);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('vi');
    let list = rows;
    if (needle && searchKeys) list = list.filter((row) => searchKeys.some((key) => String(row[key] ?? '').toLocaleLowerCase('vi').includes(needle)));
    if (sort) {
      const column = columns.find((c) => c.key === sort.key);
      const valueOf = column?.value ?? ((row) => row[sort.key]);
      list = [...list].sort((a, b) => {
        const order = compare(valueOf(a), valueOf(b));
        return valueOf(a) == null || valueOf(b) == null ? order : (sort.dir === 'desc' ? -order : order);
      });
    }
    return list;
  }, [rows, query, searchKeys, sort, columns]);

  const paged = pageSize > 0 ? pageSlice(visible, page, pageSize) : { rows: visible, page: 1, pages: 1, from: visible.length ? 1 : 0, to: visible.length, total: visible.length };
  const toggleSort = (key, num) => {
    setPage(1);
    setSort((current) => {
      if (current?.key !== key) return { key, dir: num ? 'desc' : 'asc' };
      if (current.dir === (num ? 'desc' : 'asc')) return { key, dir: num ? 'asc' : 'desc' };
      return defaultSort?.key === key ? { key, dir: num ? 'desc' : 'asc' } : null;
    });
  };
  const ariaSort = (key) => (sort?.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined);

  return (
    <div className="dtable">
      {searchKeys && (
        <div className="dtable__tools">
          <label className="field field--inline dtable__search">
            <span className="visually-hidden">{searchLabel}</span>
            <input className="input" type="search" value={query} placeholder={searchLabel} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
          </label>
          <p className="supporting" aria-live="polite">{query.trim() ? `${formatNumber(visible.length)} trên ${formatNumber(rows.length)} ${unit} đã tải` : `${formatNumber(rows.length)} ${unit}`}</p>
        </div>
      )}
      <div className="tablescroll" tabIndex={0} role="group" aria-label={caption}>
        <table className={`rtable ${compact ? 'rtable--compact' : ''}`}>
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col" aria-sort={ariaSort(column.key)} className={[column.num && 'num', column.hideNarrow && 'col-wide'].filter(Boolean).join(' ') || undefined}>
                  {column.sortable ? (
                    <button type="button" className={`rtable__sort ${sort?.key === column.key ? `is-${sort.dir}` : ''}`} onClick={() => toggleSort(column.key, column.num)}>
                      {column.label}
                      <svg viewBox="0 0 10 12" width="10" height="12" aria-hidden="true"><path className="rtable__up" d="M5 1 8.500 5h-7z" /><path className="rtable__down" d="M5 11 1.500 7h7z" /></svg>
                    </button>
                  ) : column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.rows.map((row, index) => (
              <tr key={rowKey ? rowKey(row) : index} className={rowClass?.(row)}>
                {columns.map((column, columnIndex) => {
                  const content = column.render ? column.render(row) : row[column.key];
                  const className = [column.num && 'num tabular', column.hideNarrow && 'col-wide', column.strong && 'rtable__strong', column.nowrap && 'nowrap'].filter(Boolean).join(' ') || undefined;
                  return columnIndex === (columns[0].hideNarrow ? 1 : 0) && !column.num
                    ? <th key={column.key} scope="row" className={className}>{content}</th>
                    : <td key={column.key} className={className}>{content}</td>;
                })}
              </tr>
            ))}
            {paged.rows.length === 0 && <tr><td colSpan={columns.length} className="rtable__empty">Không có dòng nào khớp với từ khóa.</td></tr>}
          </tbody>
        </table>
      </div>
      {pageSize > 0 && paged.pages > 1 && (
        <div className="pager">
          <p className="supporting">Dòng {paged.from} đến {paged.to} trên {formatNumber(paged.total)} {unit} đã tải</p>
          <div className="pager__steps">
            <button type="button" className="btn btn--secondary btn--sm" disabled={paged.page <= 1} onClick={() => setPage(paged.page - 1)}>Trang trước</button>
            <span className="supporting tabular" aria-live="polite">Trang {paged.page}/{paged.pages}</span>
            <button type="button" className="btn btn--secondary btn--sm" disabled={paged.page >= paged.pages} onClick={() => setPage(paged.page + 1)}>Trang sau</button>
          </div>
        </div>
      )}
    </div>
  );
}
