/**
 * Phân loại lỗi phát sinh khi gọi Stored Procedure.
 * Không lớp nào ở đây mang chuỗi kết nối hay stack trace ra ngoài backend.
 */

export class GatewayUsageError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'GatewayUsageError';
    this.code = code; // procedure_not_allowed | invalid_parameter | missing_parameter | unexpected_parameter
  }
}

export class SpError extends Error {
  /**
   * @param {object} info
   * @param {'business'|'duplicate_key'|'constraint'|'timeout'|'unavailable'|'deadlock'|'not_configured'|'preview_unsupported'|'system'} info.category
   */
  constructor(info) {
    super(info.internalMessage || info.category);
    this.name = 'SpError';
    this.category = info.category;
    this.sp = info.sp || null;
    this.sqlNumber = info.sqlNumber ?? null;
    this.businessMessage = info.businessMessage || null; // chỉ có với lỗi 50000–51999
    this.objectName = info.objectName || null; // tên chỉ mục hoặc ràng buộc bị vi phạm
    this.driverCode = info.driverCode || null;
  }
}

const BUSINESS_MIN = 50000;
const BUSINESS_MAX = 51999;

const isBusinessNumber = (n) => Number.isInteger(n) && n >= BUSINESS_MIN && n <= BUSINESS_MAX;

function collect(err) {
  const all = [];
  if (Array.isArray(err?.precedingErrors)) all.push(...err.precedingErrors);
  if (err) all.push(err);
  return all;
}

function extractObjectName(message, number) {
  if (typeof message !== 'string') return null;
  if (number === 2601) {
    const m = /unique index '([^']+)'/i.exec(message);
    return m ? m[1] : null;
  }
  if (number === 2627) {
    const m = /constraint '([^']+)'/i.exec(message);
    return m ? m[1] : null;
  }
  if (number === 547) {
    const m = /constraint "([^"]+)"/i.exec(message);
    return m ? m[1] : null;
  }
  return null;
}

const UNAVAILABLE_CODES = new Set(['ELOGIN', 'ESOCKET', 'ECONNCLOSED', 'ENOTOPEN', 'ECONNREFUSED', 'EINSTLOOKUP', 'ENOTFOUND', 'EALREADYCONNECTING', 'ECONNRESET']);

/** Chuyển lỗi của driver (mssql/tedious) hoặc của adapter preview thành SpError. */
export function classifyDriverError(err, sp) {
  if (err instanceof SpError) return err;

  const errors = collect(err);

  const business = errors.find((e) => isBusinessNumber(e?.number));
  if (business) {
    return new SpError({ category: 'business', sp, sqlNumber: business.number, businessMessage: String(business.message || '').trim(), internalMessage: `business ${business.number}` });
  }

  const duplicate = errors.find((e) => e?.number === 2601 || e?.number === 2627);
  if (duplicate) {
    return new SpError({ category: 'duplicate_key', sp, sqlNumber: duplicate.number, objectName: extractObjectName(duplicate.message, duplicate.number), internalMessage: `duplicate ${duplicate.number}` });
  }

  const constraint = errors.find((e) => e?.number === 547);
  if (constraint) {
    return new SpError({ category: 'constraint', sp, sqlNumber: 547, objectName: extractObjectName(constraint.message, 547), internalMessage: 'constraint 547' });
  }

  if (errors.some((e) => e?.number === 1205)) {
    return new SpError({ category: 'deadlock', sp, sqlNumber: 1205, internalMessage: 'deadlock' });
  }

  const code = err?.code || err?.originalError?.code || null;
  if (code === 'ETIMEOUT' || /timeout/i.test(String(err?.message || ''))) {
    return new SpError({ category: 'timeout', sp, driverCode: code, internalMessage: 'timeout' });
  }
  if (UNAVAILABLE_CODES.has(code)) {
    return new SpError({ category: 'unavailable', sp, driverCode: code, internalMessage: `unavailable ${code}` });
  }

  const number = Number.isInteger(err?.number) ? err.number : null;
  return new SpError({ category: 'system', sp, sqlNumber: number, driverCode: code, internalMessage: `system ${number ?? code ?? 'unknown'}` });
}
