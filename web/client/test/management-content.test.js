import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MANAGEMENT_SECTIONS } from '../src/routes/paths.js';
const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('management labels are consistent for sidebar and overview, seven reports unchanged', () => {
  assert.equal(MANAGEMENT_SECTIONS.length, 7);
  assert.deepEqual([...new Set(MANAGEMENT_SECTIONS.map(s => s.group))], ['Kinh doanh', 'Vận hành', 'Hội viên & nhân sự']);
  assert.equal(MANAGEMENT_SECTIONS.find(s => s.slug === 'van-hanh').name, 'Lưu lượng hội viên');
  assert.doesNotMatch(JSON.stringify(MANAGEMENT_SECTIONS), /lấp đầy|Con người/i);
  assert.match(read('layouts/ManagementLayout.jsx'), /navName = \(section\) => section\.name/);
});

test('management display distinguishes visit counts, hourly capacity and instantaneous occupancy', () => {
  const ops = read('features/management/reports/OperationsPage.jsx');
  const home = read('features/management/ManagementHome.jsx');
  assert.match(ops, /số hội viên khác nhau có mặt trong khung giờ \/ sức chứa chi nhánh × 100%/);
  assert.match(ops, /không phải số người có mặt tức thời/);
  assert.match(home, /không phải số người có mặt tức thời/);
  assert.doesNotMatch(ops, /lấp đầy/i);
});

test('inventory copy preserves comparison and member-care copy states the two time windows', () => {
  const inventory = read('features/management/reports/InventoryPage.jsx');
  const members = read('features/management/reports/MembersPage.jsx');
  assert.match(inventory, /Tồn tối thiểu/);
  assert.match(inventory, /i\.belowMin \? <span className="tag tag--warning">Cần nhập thêm/);
  assert.match(members, /Gói hết hạn trong 7 ngày tới và chưa có gói cùng loại nối tiếp/);
  assert.match(members, /không đến tập trong 30 ngày gần nhất/);
});
