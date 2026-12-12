import { ApiError } from '../http/errors.js';
import { sendError } from '../http/respond.js';
import { GatewayUsageError, SpError } from '../database/errors.js';

function fromSpError(err, config) {
  switch (err.category) {
    case 'business':
      // Thông điệp tiếng Việt do SP hoặc trigger của nhóm phát ra (mã 50000–51999).
      return { status: 'business_error', httpStatus: 422, message: err.businessMessage || 'Thao tác vi phạm quy tắc nghiệp vụ.', details: { code: err.sqlNumber } };
    case 'duplicate_key':
      return { status: 'rejected', httpStatus: 409, message: 'Thao tác không được chấp nhận vì trùng với dữ liệu đã có.', details: { code: err.sqlNumber } };
    case 'constraint':
      return { status: 'rejected', httpStatus: 409, message: 'Thao tác không được chấp nhận vì dữ liệu không thỏa một ràng buộc của hệ thống.', details: { code: 547 } };
    case 'deadlock':
      return { status: 'system_error', httpStatus: 503, message: 'Hệ thống đang bận xử lý một thao tác khác. Vui lòng thử lại.', details: { code: 1205 } };
    case 'timeout':
      return { status: 'system_error', httpStatus: 504, message: 'Hệ thống phản hồi quá lâu. Vui lòng thử lại.', details: { code: 'timeout' } };
    case 'unavailable':
      return { status: 'system_error', httpStatus: 503, message: 'Hệ thống chưa kết nối được dữ liệu. Vui lòng thử lại sau ít phút.', details: { code: 'db_unavailable' } };
    case 'not_configured':
      return { status: 'system_error', httpStatus: 503, message: 'Hệ thống chưa được cấu hình xong nên chưa tải được dữ liệu.', details: { code: 'db_not_configured', missing: config.missingDb } };
    case 'preview_unsupported':
      return { status: 'not_implemented', httpStatus: 501, message: 'Dữ liệu mẫu chưa có nội dung cho chức năng này.', details: { code: 'preview_unsupported' } };
    default:
      return { status: 'system_error', httpStatus: 500, message: 'Hệ thống gặp lỗi khi xử lý yêu cầu. Vui lòng thử lại.', details: { code: err.sqlNumber ?? 'unknown' } };
  }
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const { config } = req.app.locals;

  if (err instanceof ApiError) {
    return sendError(req, res, err);
  }
  if (err instanceof GatewayUsageError) {
    return sendError(req, res, { status: 'validation_error', httpStatus: 400, message: 'Dữ liệu gửi lên không hợp lệ.', details: { reason: err.message } });
  }
  if (err instanceof SpError) {
    if (!['business', 'duplicate_key', 'constraint'].includes(err.category)) {
      console.error(`[api] ${res.locals.ctx?.requestId} SpError ${err.category} sp=${err.sp} code=${err.sqlNumber ?? err.driverCode ?? '-'}`);
    }
    return sendError(req, res, fromSpError(err, config));
  }
  if (err?.type === 'entity.parse.failed' || err?.type === 'entity.too.large') {
    return sendError(req, res, { status: 'validation_error', httpStatus: 400, message: 'Nội dung gửi lên không đọc được.' });
  }

  // Lỗi không lường trước: ghi tên lỗi ở backend, không trả stack trace hay chi tiết hệ thống cho client.
  console.error(`[api] ${res.locals.ctx?.requestId} unexpected ${err?.name}: ${err?.message}`);
  return sendError(req, res, { status: 'system_error', httpStatus: 500, message: 'Hệ thống gặp lỗi khi xử lý yêu cầu. Vui lòng thử lại.' });
}
