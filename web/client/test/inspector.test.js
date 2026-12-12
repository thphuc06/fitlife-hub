import test from 'node:test';
import assert from 'node:assert/strict';
import { compareLabels, entryLabel, labelsOf, median, summarizeLabel, UNLABELLED } from '../src/lib/inspector.js';
import { maskPath } from '../src/services/inspectorStore.js';

const call = (sp, durationMs, status = 'success') => ({ sp, durationMs, status, resultSets: 1, rows: [1], returnValue: 0 });
const entry = (label, calls, source = 'sqlserver') => ({ label, profileLabel: null, source, calls });

test('trung vị: dãy lẻ, dãy chẵn, dãy rỗng', () => {
  assert.equal(median([5, 1, 9]), 5);
  assert.equal(median([4, 2, 8, 6]), 5);
  assert.equal(median([]), null);
  assert.equal(median([Number.NaN, 3]), 3);
});

test('nhãn của request: nhãn người dùng, rồi nhãn backend, rồi chưa đặt nhãn', () => {
  assert.equal(entryLabel({ label: 'Sau tối ưu', profileLabel: 'DB cá nhân' }), 'Sau tối ưu');
  assert.equal(entryLabel({ label: null, profileLabel: 'DB cá nhân' }), 'DB cá nhân');
  assert.equal(entryLabel({ label: null, profileLabel: null }), UNLABELLED);
  assert.deepEqual(labelsOf([entry('A', []), entry('B', []), entry('A', [])]), ['A', 'B']);
});

test('gộp theo nhãn chỉ tính lần gọi thành công', () => {
  const entries = [
    entry('A', [call('usp_TyLeLapDay', 10), call('usp_CheckIn', 99, 'rejected')]),
    entry('A', [call('usp_TyLeLapDay', 30)]),
    entry('B', [call('usp_TyLeLapDay', 4)]),
  ];
  const summary = summarizeLabel(entries, 'A');
  assert.equal(summary.requests, 2);
  assert.deepEqual(summary.bySp.get('usp_TyLeLapDay'), { count: 2, medianMs: 20 });
  assert.equal(summary.bySp.has('usp_CheckIn'), false);
});

test('đối chiếu hai nhãn: chênh lệch chỉ có khi cả hai bên có số đo', () => {
  const entries = [
    entry('A', [call('usp_TyLeLapDay', 20), call('usp_BaoCaoTonKho', 8)]),
    entry('B', [call('usp_TyLeLapDay', 12.5)], 'fixture'),
  ];
  const result = compareLabels(entries, 'A', 'B');
  assert.deepEqual(result.rows.map((r) => r.sp), ['usp_BaoCaoTonKho', 'usp_TyLeLapDay']);
  assert.equal(result.rows[0].deltaMs, null);
  assert.equal(result.rows[1].deltaMs, -7.5);
  assert.equal(result.b.sources.has('fixture'), true);
});

test('đường dẫn trong nhật ký không giữ query string và mã số', () => {
  assert.equal(maskPath('/member/appointments/50123/cancel'), '/member/appointments/:id/cancel');
  assert.equal(maskPath('/management/revenue/branch?year=2026'), '/management/revenue/branch');
  assert.equal(maskPath('/trainer/schedule/week?start=2026-12-07'), '/trainer/schedule/week');
});
