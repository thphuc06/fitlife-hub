import test from 'node:test';
import assert from 'node:assert/strict';
import { gateChoices, reconcileGateKey } from '../src/lib/gate.js';

// Hình dạng branches[].gates của GET /api/demo/gate/options (theo sql/05_seed/seed.sql: chi nhánh số lẻ không có Spa).
const gym = [{ key: 'G1', zone: 'Gym', number: 1 }, { key: 'G2', zone: 'Gym', number: 2 }, { key: 'Y1', zone: 'Yoga', number: 1 }];
const spa = { key: 'S1', zone: 'Spa', number: 1 };
const branches = [
  { id: 'CN01', name: 'FitLife Quận 1', gates: gym },
  { id: 'CN02', name: 'FitLife Quận 3', gates: [...gym, spa] },
  { id: 'CN03', name: 'FitLife Quận 5', gates: gym },
  { id: 'CN04', name: 'FitLife Quận 7', gates: [...gym, spa] },
];

test('BE-4: chi nhánh số lẻ không có lựa chọn Spa; chi nhánh số chẵn có Spa, cửa 1', () => {
  assert.deepEqual(gateChoices(branches, 'CN01').map((c) => c.value), ['G1', 'G2', 'Y1']);
  assert.deepEqual(gateChoices(branches, 'CN02').map((c) => c.value), ['G1', 'G2', 'Y1', 'S1']);
  assert.deepEqual(gateChoices(branches, 'CN04').at(-1), { value: 'S1', label: 'Spa, cửa 1' });
  assert.deepEqual(gateChoices(branches, 'CN01')[1], { value: 'G2', label: 'Gym, cửa 2' });
});

test('BE-4: đang chọn Spa ở chi nhánh chẵn rồi chuyển sang chi nhánh lẻ thì về cửa hợp lệ đầu tiên', () => {
  assert.equal(reconcileGateKey('S1', gateChoices(branches, 'CN01')), 'G1');
  assert.equal(reconcileGateKey('S1', gateChoices(branches, 'CN03')), 'G1');
  // Cửa vẫn có ở chi nhánh mới thì giữ nguyên lựa chọn.
  assert.equal(reconcileGateKey('S1', gateChoices(branches, 'CN04')), 'S1');
  assert.equal(reconcileGateKey('Y1', gateChoices(branches, 'CN01')), 'Y1');
  assert.equal(reconcileGateKey('G2', gateChoices(branches, 'CN02')), 'G2');
});

test('chưa có chi nhánh hoặc danh bạ không tải được: không có lựa chọn và giữ nguyên cửa đang chọn', () => {
  assert.deepEqual(gateChoices(branches, ''), []);
  assert.deepEqual(gateChoices(undefined, 'CN01'), []);
  assert.deepEqual(gateChoices([{ id: 'CN05', name: 'Không có cửa' }], 'CN05'), []);
  assert.equal(reconcileGateKey('S1', []), 'S1');
});
