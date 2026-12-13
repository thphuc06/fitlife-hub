import test from 'node:test';
import assert from 'node:assert/strict';
import { tierProgress, tierStyle } from '../src/lib/tier.js';

test('chất liệu thẻ đi theo TenHang; giá trị lạ dùng biến thể trung tính', () => {
  assert.deepEqual(tierStyle('Silver'), { key: 'silver', material: 'Brushed Silver' });
  assert.equal(tierStyle('Gold').key, 'gold');
  assert.equal(tierStyle('Platinum').material, 'Iridescent Titanium');
  assert.deepEqual(tierStyle('Diamond'), { key: 'neutral', material: null });
  assert.equal(tierStyle(undefined).key, 'neutral');
});

test('tiến trình = chi tiêu 12 tháng / ngưỡng hạng kế tiếp, tính từ 0 đ', () => {
  const progress = tierProgress({ spend12m: 7425000, nextTier: 'Gold', amountToNextTier: 2575000, nextTierThreshold: 10000000 });
  assert.equal(progress.percent, 74);
  assert.ok(Math.abs(progress.ratio - 0.7425) < 1e-9);
});

test('hạng cao nhất không có thanh tiến trình', () => {
  assert.equal(tierProgress({ spend12m: 33992000, nextTier: null, amountToNextTier: null, nextTierThreshold: null }), null);
  assert.equal(tierProgress(null), null);
});

test('tỷ lệ luôn nằm trong đoạn 0 đến 1', () => {
  assert.equal(tierProgress({ spend12m: 0, nextTier: 'Gold', nextTierThreshold: 10000000 }).ratio, 0);
  assert.equal(tierProgress({ spend12m: 12000000, nextTier: 'Gold', nextTierThreshold: 10000000 }).ratio, 1);
});
