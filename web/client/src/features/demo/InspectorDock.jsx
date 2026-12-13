import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PATHS } from '../../routes/paths.js';
import { useInspector } from '../../hooks/useInspector.js';
import { useSession } from '../../hooks/useSession.js';
import { inspectorStore } from '../../services/inspectorStore.js';
import { compareLabels, entryLabel, labelsOf } from '../../lib/inspector.js';

const STATUS_LABEL = { success: 'Thành công', rejected: 'Bị từ chối', business_error: 'Lỗi nghiệp vụ', system_error: 'Lỗi hệ thống', not_found: 'Không tìm thấy', validation_error: 'Sai dữ liệu', unauthorized: 'Chưa có phiên', forbidden: 'Không có quyền', not_implemented: 'Chưa triển khai', network_error: 'Mất kết nối' };
const SOURCE_LABEL = { sqlserver: 'SQL Server', fixture: 'Dữ liệu minh họa (Preview Mode)', fake: 'Driver kiểm thử' };
const ms = (value) => (value == null ? 'không đo' : `${value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} ms`);

function exportLog(entries) {
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), note: 'Số đo tại backend và trình duyệt; không phải thời gian thực thi nội bộ của SQL Server.', entries }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fitlife-inspector-${Date.now()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Đối chiếu hai nhãn phiên đo đã ghi: số lần gọi và trung vị thời gian gọi SP của từng Stored Procedure. */
function ComparePanel({ entries }) {
  const labels = labelsOf(entries);
  const [pick, setPick] = useState({ a: null, b: null });
  const a = labels.includes(pick.a) ? pick.a : labels[1] ?? labels[0] ?? null;
  const b = labels.includes(pick.b) ? pick.b : labels[0] ?? null;
  if (labels.length < 2) {
    return <p className="insp__empty">Cần ít nhất hai nhãn phiên đo trong nhật ký. Đặt nhãn, thao tác trên giao diện, rồi đổi nhãn (ví dụ sau khi chuyển sang một cơ sở dữ liệu khác) và lặp lại đúng các thao tác đó.</p>;
  }
  const result = compareLabels(entries, a, b);
  const usesFixture = result.a.sources.has('fixture') || result.b.sources.has('fixture');
  return (
    <div className="insp__compare">
      <div className="insp__pickers">
        <label>Phiên A<select className="insp__select" value={a} onChange={(e) => setPick({ a: e.target.value, b })}>{labels.map((l) => <option key={l} value={l}>{l}</option>)}</select></label>
        <label>Phiên B<select className="insp__select" value={b} onChange={(e) => setPick({ a, b: e.target.value })}>{labels.map((l) => <option key={l} value={l}>{l}</option>)}</select></label>
      </div>
      {usesFixture && <p className="insp__warn">Ít nhất một phiên gồm số đo trên dữ liệu minh họa (Preview Mode). Bảng dưới đây không nói gì về hiệu năng của SQL Server.</p>}
      <div className="insp__scroll">
        <table className="insp__calls insp__calls--compare">
          <thead><tr><th scope="col">Stored Procedure</th><th scope="col">A: số lần</th><th scope="col">A: trung vị</th><th scope="col">B: số lần</th><th scope="col">B: trung vị</th><th scope="col">B trừ A</th></tr></thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.sp}>
                <th scope="row">{row.sp}</th>
                <td data-label="A: số lần">{row.a?.count ?? 0}</td><td data-label="A: trung vị">{row.a ? ms(row.a.medianMs) : 'không có'}</td>
                <td data-label="B: số lần">{row.b?.count ?? 0}</td><td data-label="B: trung vị">{row.b ? ms(row.b.medianMs) : 'không có'}</td>
                <td data-label="B trừ A">{row.deltaMs == null ? 'không so được' : ms(row.deltaMs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="insp__note">Chỉ tính các lần gọi thành công. Phép đối chiếu chỉ có ý nghĩa khi hai phiên chạy trên cùng máy, cùng dữ liệu, cùng tham số và cùng trình tự thao tác; số lần gọi ít thì trung vị dao động mạnh. Bảng này không thay cho sql/09_measure.sql, STATISTICS IO/TIME hay execution plan.</p>
    </div>
  );
}

/**
 * Performance Inspector: chỉ xuất hiện khi backend đặt INSPECTOR_ENABLED=true; mặc định tắt.
 * Hiển thị từng lần gọi Stored Procedure của mỗi request. Không hiển thị tham số, kết quả hay dữ liệu cá nhân.
 */
export function InspectorDock() {
  const { session } = useSession();
  const { enabled, open, entries, label } = useInspector();
  const [tab, setTab] = useState('log');
  // Chỉ hiện trong các khu vực nghiệp vụ, sau khi đăng nhập; không hiện trên các trang công khai.
  if (!session?.inspectorAvailable || !session.user) return null;

  const toggle = () => {
    if (!enabled) { inspectorStore.setEnabled(true); inspectorStore.setOpen(true); return; }
    inspectorStore.setOpen(!open);
  };
  const preview = session.mode === 'preview';

  return (
    <>
      <button type="button" className={`insp-toggle ${enabled ? 'is-on' : ''}`} onClick={toggle} aria-expanded={open} aria-controls="inspector-panel">
        <span className="insp-toggle__dot" aria-hidden="true" />
        Inspector{enabled ? `: ${entries.length}` : ''}
      </button>

      {open && (
        <aside id="inspector-panel" className="insp" aria-label="Performance Inspector">
          <header className="insp__head">
            <div>
              <h2>Performance Inspector</h2>
              <p>{preview ? 'Preview Mode: không có phép đo SQL Server' : `Database Mode${session.profileLabel ? `, nhãn của backend: ${session.profileLabel}` : ''}`}</p>
            </div>
            <button type="button" className="insp__btn" onClick={() => inspectorStore.setOpen(false)} aria-label="Thu gọn Inspector">Thu gọn</button>
          </header>

          <div className="insp__legend">
            {preview && <p className="insp__warn">Các lời gọi dưới đây chạy trên dữ liệu minh họa. Thời gian là thời gian xử lý dữ liệu minh họa, không dùng làm số đo hiệu năng.</p>}
            <p><strong>Gọi SP</strong> đo tại backend quanh lời gọi qua driver, gồm cả truyền và nhận dữ liệu. <strong>API latency</strong> đo tại trình duyệt. Không số nào là thời gian thực thi nội bộ của SQL Server.</p>
            <label className="insp__label">
              <span>Nhãn phiên đo</span>
              <input className="insp__input" value={label} maxLength={40} onChange={(e) => inspectorStore.setLabel(e.target.value)} placeholder={session.profileLabel || 'Ví dụ: Sau tối ưu'} />
            </label>
            <p className="insp__note">Nhãn do bạn đặt và được gắn vào các request ghi từ bây giờ. Website không kiểm chứng nhãn có đúng với trạng thái của cơ sở dữ liệu hay không.</p>
          </div>

          {session.demoTools?.gate && (
            <p className="insp__demotools">Công cụ mô phỏng: <Link to={PATHS.gateSimulator} onClick={() => inspectorStore.setOpen(false)}>Cửa kiểm soát</Link></p>
          )}

          <div className="insp__tools">
            <div className="insp__tabs" role="tablist" aria-label="Chế độ xem của Inspector">
              <button type="button" role="tab" aria-selected={tab === 'log'} className={`insp__btn ${tab === 'log' ? 'is-active' : ''}`} onClick={() => setTab('log')}>Nhật ký</button>
              <button type="button" role="tab" aria-selected={tab === 'compare'} className={`insp__btn ${tab === 'compare' ? 'is-active' : ''}`} onClick={() => setTab('compare')}>Đối chiếu hai phiên</button>
            </div>
            <button type="button" className="insp__btn" onClick={() => inspectorStore.clear()} disabled={entries.length === 0}>Xóa nhật ký</button>
            <button type="button" className="insp__btn" onClick={() => exportLog(entries)} disabled={entries.length === 0}>Xuất JSON</button>
            <button type="button" className="insp__btn" onClick={() => inspectorStore.setEnabled(false)}>Tắt Inspector</button>
          </div>

          {tab === 'compare' && <ComparePanel entries={entries} />}

          {tab === 'log' && (entries.length === 0 ? (
            <p className="insp__empty">Chưa có request nào được ghi. Thao tác trên giao diện để xem các lần gọi Stored Procedure.</p>
          ) : (
            <ol className="insp__list">
              {entries.map((entry) => (
                <li key={entry.id} className="insp__entry">
                  <p className="insp__req"><span className="insp__method">{entry.method}</span> <span className="insp__path">{entry.path}</span></p>
                  <p className="insp__meta">
                    <span>{entry.at}</span>
                    <span className={`insp__status insp__status--${entry.status}`}>{STATUS_LABEL[entry.status] ?? entry.status}</span>
                    <span>API latency {ms(entry.latencyMs)}</span>
                    <span>Xử lý tại backend {ms(entry.serverMs)}</span>
                  </p>
                  {entry.calls.length > 0 ? (
                    <table className="insp__calls">
                      <thead><tr><th scope="col">Stored Procedure</th><th scope="col">Gọi SP</th><th scope="col">Result set</th><th scope="col">Số dòng</th><th scope="col">RETURN</th><th scope="col">Trạng thái</th></tr></thead>
                      <tbody>
                        {entry.calls.map((call, index) => (
                          <tr key={`${call.sp}-${index}`}>
                            <th scope="row">{call.sp}</th>
                            <td data-label="Gọi SP">{ms(call.durationMs)}</td>
                            <td data-label="Result set">{call.resultSets}</td>
                            <td data-label="Dòng">{call.rows.length ? call.rows.join(' + ') : '0'}</td>
                            <td data-label="RETURN">{call.returnValue ?? 'không có'}</td>
                            <td className={`insp__status insp__status--${call.status}`}>{STATUS_LABEL[call.status] ?? call.status}{call.errorCode ? ` (${call.errorCode})` : ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="insp__none">{entry.measured ? 'Request này không gọi Stored Procedure nào.' : 'Backend không gửi số đo cho request này.'}</p>
                  )}
                  <p className="insp__source">Nhãn: {entryLabel(entry)}{entry.source ? `. Nguồn: ${SOURCE_LABEL[entry.source] ?? entry.source}` : ''}</p>
                </li>
              ))}
            </ol>
          ))}
        </aside>
      )}
    </>
  );
}
