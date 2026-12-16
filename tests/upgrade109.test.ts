import test from 'node:test';
import assert from 'node:assert/strict';
import { usdRow, nsoRows, fredRows } from '../server/macro.mjs';
test('macro uses observation day as availability, skips missing values, future and ambiguous reports', () => {
  const day = '2026-12-16';
  const r = fredRows(
    'fed',
    'observation_date,DFF\n2026-12-13,4\n2026-12-14,\n2026-12-15,3\n2026-12-17,6',
    day
  );
  assert.deepEqual(
    r.map((x: { value: number }) => x.value),
    [4, 3]
  );
  assert.equal(r[0].availableOn, day);
  assert.equal(
    usdRow('<DateTime>12/16/2026 8 PM</DateTime><Exrate CurrencyCode="USD" Sell="26,000.00"/>', day)[0].value,
    26000
  );
  const report =
    'Kỳ tham chiếu: 11/2026 Chỉ số giá tiêu dùng (CPI) tháng Mười Một tăng 1% so với tháng trước và giảm 2,3% so với cùng kỳ năm trước.';
  assert.equal(nsoRows(report, 'NSO', day)[0].value, -2.3);
  assert.deepEqual(nsoRows(report.replace('cùng kỳ năm trước', 'tháng trước'), 'NSO', day), []);
});
