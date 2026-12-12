import { performance } from 'node:perf_hooks';
import { PROCEDURES } from './procedures.js';
import { GatewayUsageError, classifyDriverError } from './errors.js';
import {
  isDateString, isTimeString, dateStringToDriver, timeStringToDriver,
  driverToDateString, driverToTimeString, driverToDateTimeString,
} from './serialize.js';

const INT_RANGES = { Int: [-2147483648, 2147483647], SmallInt: [-32768, 32767], TinyInt: [0, 255] };

function coerceParam(spec, value, sp) {
  const fail = (why) => new GatewayUsageError('invalid_parameter', `${sp}.@${spec.name}: ${why}`);

  if (value === undefined || value === null || value === '') {
    if (spec.optional) return null;
    throw new GatewayUsageError('missing_parameter', `${sp}.@${spec.name} là bắt buộc`);
  }

  switch (spec.sql) {
    case 'Int':
    case 'SmallInt':
    case 'TinyInt': {
      const n = typeof value === 'number' ? value : Number(value);
      const [min, max] = INT_RANGES[spec.sql];
      if (!Number.isInteger(n) || n < min || n > max) throw fail(`phải là số nguyên trong khoảng ${min}..${max}`);
      return n;
    }
    case 'Char': {
      const s = String(value);
      if (s.length === 0 || s.length > spec.length || !/^[A-Za-z0-9]+$/.test(s)) throw fail(`phải là mã chữ số tối đa ${spec.length} ký tự`);
      return s;
    }
    case 'NVarChar': {
      const s = String(value);
      if (s.length > spec.length) throw fail(`dài tối đa ${spec.length} ký tự`);
      return s;
    }
    case 'Date':
      if (!isDateString(value)) throw fail('phải có dạng YYYY-MM-DD');
      return dateStringToDriver(value);
    case 'Time':
      if (!isTimeString(value)) throw fail('phải có dạng HH:mm');
      return timeStringToDriver(value);
    default:
      throw fail(`kiểu ${spec.sql} chưa được hỗ trợ`);
  }
}

function normalizeRow(row, rsSpec) {
  const out = { ...row };
  if (rsSpec) {
    for (const col of rsSpec.dates) if (col in out) out[col] = driverToDateString(out[col]);
    for (const col of rsSpec.times) if (col in out) out[col] = driverToTimeString(out[col]);
    for (const col of rsSpec.datetimes) if (col in out) out[col] = driverToDateTimeString(out[col]);
  }
  // Lưới an toàn: cột ngày giờ chưa khai báo vẫn không được rò ra dưới dạng Date có múi giờ.
  for (const key of Object.keys(out)) {
    if (out[key] instanceof Date) out[key] = driverToDateTimeString(out[key]);
  }
  return out;
}

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * SP gateway: điểm duy nhất của backend chạm vào cơ sở dữ liệu.
 *
 * call(name, params, ctx) trả về { returnValue, recordsets, output, durationMs }.
 * - Chỉ gọi được SP có trong danh mục PROCEDURES.
 * - SP ghi trả RETURN 1 KHÔNG phải là lỗi: nơi gọi phải kiểm tra returnValue.
 * - Lỗi của driver được phân loại thành SpError.
 * - Mỗi lần gọi ghi một bản ghi đo vào ctx.inspector.calls; bản ghi không chứa giá trị tham số hay dữ liệu trả về.
 */
export function createGateway({ driver }) {
  async function call(name, params = {}, ctx = null) {
    const spec = PROCEDURES[name];
    if (!spec) throw new GatewayUsageError('procedure_not_allowed', `Stored Procedure "${name}" không nằm trong danh mục được phép gọi`);

    const known = new Set(spec.params.filter((p) => !p.output).map((p) => p.name));
    for (const key of Object.keys(params)) {
      if (!known.has(key)) throw new GatewayUsageError('unexpected_parameter', `${name} không có tham số @${key}`);
    }

    const driverParams = {};
    for (const p of spec.params) {
      if (p.output) continue;
      driverParams[p.name] = coerceParam(p, params[p.name], name);
    }

    const metric = {
      sp: name, kind: spec.kind, source: driver.source,
      durationMs: null, resultSets: 0, rows: [], returnValue: null, status: 'success', errorCode: null,
    };
    if (ctx?.inspector) ctx.inspector.calls.push(metric);

    const startedAt = performance.now();
    let raw;
    try {
      raw = await driver.execute(name, spec, driverParams);
    } catch (err) {
      metric.durationMs = round2(performance.now() - startedAt);
      const spError = classifyDriverError(err, name);
      metric.status = spError.category === 'business' ? 'business_error' : 'system_error';
      metric.errorCode = spError.sqlNumber ?? spError.driverCode ?? spError.category;
      throw spError;
    }
    const durationMs = round2(performance.now() - startedAt);

    const recordsets = (raw.recordsets || []).map((rows, index) => rows.map((row) => normalizeRow(row, spec.resultSets[index])));
    const returnValue = Number.isInteger(raw.returnValue) ? raw.returnValue : 0;

    metric.durationMs = durationMs;
    metric.resultSets = recordsets.length;
    metric.rows = recordsets.map((rows) => rows.length);
    metric.returnValue = returnValue;
    metric.status = spec.kind === 'write' && returnValue !== 0 ? 'rejected' : 'success';

    // Tên cột của từng result set: lấy từ metadata của driver; nếu không có thì suy từ dòng đầu, và null khi result set rỗng.
    const columns = recordsets.map((rows, index) => {
      const fromDriver = raw.columns?.[index];
      if (fromDriver?.length) return [...fromDriver];
      return rows.length ? Object.keys(rows[0]) : null;
    });

    return { returnValue, recordsets, columns, output: { ...(raw.output || {}) }, durationMs };
  }

  return { call, source: driver.source };
}
